-- =====================================================================
-- Student PIN (blueprint 4.11). Run AFTER 001-015, once.
--
-- Every student gets a 6-digit PIN that is handed out at registration and printed on the report card.
-- It will be used (together with the student ID) by the results lookup on the public website (a later update).
-- On its own the PIN opens nothing yet.
--
-- How it works: no PIN is stored anywhere. The PIN is worked out from the student's id, a version number and a
-- secret key that lives in a private table nobody can read through the app. Because it is worked out, the same PIN can
-- be shown again at registration, on the profile and on the report card. "Reissue" raises the version number, so a new
-- PIN is worked out and the old one stops working.
-- Keep the database backups: the key is part of the data. A database built again from these files alone has a new key,
-- and every PIN would change.
-- =====================================================================

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.secrets (
  name text primary key,
  value bytea not null
);
revoke all on private.secrets from public, anon, authenticated;
insert into private.secrets (name, value) values ('pin_key', gen_random_bytes(32)) on conflict do nothing;

alter table public.students add column pin_version integer not null default 1 check (pin_version >= 1);

-- A record of every reissue (who, why, when). The PIN itself is never recorded.
create table public.pin_events (
  id bigserial primary key,
  student_id uuid not null references public.students(id) on delete cascade,
  action text not null check (action in ('reissued')),
  from_version integer not null,
  to_version integer not null,
  reason text not null check (length(trim(reason)) >= 5),
  by_profile uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.pin_events enable row level security;
create policy "pin events read" on public.pin_events for select to authenticated
  using (public.has_role(array['system_admin', 'director', 'vice_director', 'registrar']::app_role[]));

-- The PIN for one student and version: 6 digits from an HMAC of the student id.
create or replace function private.pin_for(p_student uuid, p_version integer) returns text
language plpgsql stable security definer set search_path = private, public, extensions as $$
declare k bytea; h bytea; n bigint;
begin
  select value into k from private.secrets where name = 'pin_key';
  h := hmac(convert_to(p_student::text || ':' || p_version::text, 'UTF8'), k, 'sha256');
  n := ('x' || encode(substring(h from 1 for 6), 'hex'))::bit(48)::bigint;
  return lpad((n % 1000000)::text, 6, '0');
end $$;
revoke all on function private.pin_for(uuid, integer) from public, anon, authenticated;

-- For the results lookup (a later update): does this PIN belong to this student?
create or replace function private.pin_matches(p_student uuid, p_pin text) returns boolean
language plpgsql stable security definer set search_path = private, public, extensions as $$
declare v integer;
begin
  select pin_version into v from public.students where id = p_student;
  if v is null or p_pin is null then return false; end if;
  return private.pin_for(p_student, v) = trim(p_pin);
end $$;
revoke all on function private.pin_matches(uuid, text) from public, anon, authenticated;

-- Who may see a student's PIN: the system admin, registrar, director and vice director, and the homeroom teacher
-- of a section the student is placed in this academic year (they hand out the report cards).
create or replace function public.can_see_pin(p_student uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(
    public.has_role(array['system_admin', 'registrar', 'director', 'vice_director']::app_role[])
    or exists (
      select 1 from public.enrollments e
      join public.sections s on s.id = e.section_id
      join public.academic_years y on y.id = e.academic_year_id and y.is_current
      where e.student_id = p_student and s.homeroom_staff_id is not null and s.homeroom_staff_id = public.my_staff_id()),
    false)
$$;
revoke all on function public.can_see_pin(uuid) from public, anon;
grant execute on function public.can_see_pin(uuid) to authenticated;

create or replace function public.student_pin(p_student uuid) returns text
language plpgsql stable security definer set search_path = public, private, extensions as $$
declare v integer;
begin
  if not public.can_see_pin(p_student) then raise exception 'Not allowed'; end if;
  select pin_version into v from public.students where id = p_student;
  if v is null then raise exception 'Student not found'; end if;
  return private.pin_for(p_student, v);
end $$;
revoke all on function public.student_pin(uuid) from public, anon;
grant execute on function public.student_pin(uuid) to authenticated;

-- Many at once (for printing a whole section's report cards). Students the caller may not see are left out.
create or replace function public.students_pins(p_students uuid[]) returns table (student_id uuid, pin text)
language plpgsql stable security definer set search_path = public, private, extensions as $$
begin
  if coalesce(array_length(p_students, 1), 0) > 500 then raise exception 'Too many students at once'; end if;
  return query
    select s.id, private.pin_for(s.id, s.pin_version)
    from public.students s
    where s.id = any (p_students) and public.can_see_pin(s.id);
end $$;
revoke all on function public.students_pins(uuid[]) from public, anon;
grant execute on function public.students_pins(uuid[]) to authenticated;

-- A new PIN for one student. The old PIN stops working at once. A reason is required and recorded.
create or replace function public.reissue_student_pin(p_student uuid, p_reason text) returns text
language plpgsql security definer set search_path = public, private, extensions as $$
declare v integer;
begin
  if not public.has_role(array['system_admin', 'registrar', 'director', 'vice_director']::app_role[]) then
    raise exception 'Not allowed';
  end if;
  if length(trim(coalesce(p_reason, ''))) < 5 then raise exception 'Write a short reason (at least 5 characters)'; end if;
  select pin_version into v from public.students where id = p_student for update;
  if v is null then raise exception 'Student not found'; end if;
  perform set_config('hmm.pin_reissue', 'on', true);
  update public.students set pin_version = v + 1 where id = p_student;
  perform set_config('hmm.pin_reissue', 'off', true);
  insert into public.pin_events (student_id, action, from_version, to_version, reason, by_profile)
  values (p_student, 'reissued', v, v + 1, trim(p_reason), auth.uid());
  return private.pin_for(p_student, v + 1);
end $$;
revoke all on function public.reissue_student_pin(uuid, text) from public, anon;
grant execute on function public.reissue_student_pin(uuid, text) to authenticated;

-- The version can only change through reissue_student_pin (so every change has a reason on record).
create or replace function public.students_pin_guard() returns trigger
language plpgsql as $$
begin
  if new.pin_version is distinct from old.pin_version
     and coalesce(current_setting('hmm.pin_reissue', true), '') <> 'on' then
    raise exception 'A PIN can only be changed with "Reissue PIN"';
  end if;
  return new;
end $$;
create trigger students_pin_guard before update on public.students
for each row execute function public.students_pin_guard();
