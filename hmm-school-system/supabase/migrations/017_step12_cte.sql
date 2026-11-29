-- Step 12, part 1: CTE (Career and Technical Education). Run once, after 001-016.
-- Decided with the school owner (blueprint 4.12):
--   * CTE is NOT a stream. A CTE student is still Natural or Social Science and additionally learns ONE of four CTE tracks
--     in a separate CTE section. The CTE section teaches only the track subject; the common subjects stay in the normal section.
--   * CTE exists only in Grades 11 and 12. Every Grade 11 student ranks the four tracks 1 to 4 (compulsory).
--   * Each track has its own sections, created by the people who can already create sections. A track's seats are the total
--     capacity of its sections. The system never creates a CTE section by itself.
--   * Allocation works in rounds (1st choice, then 2nd, ...); a placement is final once made. Students with no seat stay listed
--     as "unplaced" until more sections are made.
-- Part 1 = the data, the choices, the sections and the allocation. Part 2 (marks, report cards, promotion, teachers) follows.
-- Nothing here changes marks, attendance or reports: the four CTE subjects are NOT put into grade_subjects yet.

-- ---------- 1. The CTE department and its four subjects ----------
alter table public.departments add column if not exists is_cte boolean not null default false;
create unique index if not exists departments_one_cte on public.departments ((true)) where is_cte;

alter table public.subjects add column if not exists department_id uuid references public.departments(id) on delete set null;

insert into public.departments (name, name_am, is_cte) values ('CTE', 'CTE', true)
on conflict (name) do update set is_cte = true;

insert into public.subjects (code, name, name_am, department_id)
select v.code, v.name, v.name_am, (select id from public.departments where is_cte)
from (values
  ('CTE_WEB', 'Web design and development', 'የድረ-ገጽ ዲዛይን እና ልማት'),
  ('CTE_CON', 'Construction and finishing', 'ግንባታ እና ማጠናቀቂያ'),
  ('CTE_ACC', 'Accounting', 'ሂሳብ አያያዝ'),
  ('CTE_MKT', 'Marketing', 'ግብይት')
) as v(code, name, name_am)
on conflict (code) do update set department_id = excluded.department_id;

create or replace function public.is_cte_subject(p_subject uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.subjects s join public.departments d on d.id = s.department_id
                 where s.id = p_subject and d.is_cte)
$$;

-- Who runs CTE work: the same people who may create sections (section write rule of 002).
create or replace function public.cte_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select public.has_role(array['system_admin','director','vice_director','registrar']::app_role[])
$$;

-- ---------- 2. CTE sections ----------
alter table public.sections add column if not exists cte_subject_id uuid references public.subjects(id) on delete restrict;

drop index if exists public.sections_unique;
create unique index sections_unique on public.sections (
  academic_year_id, grade_id,
  coalesce(stream_id, '00000000-0000-0000-0000-000000000000'::uuid),
  coalesce(cte_subject_id, '00000000-0000-0000-0000-000000000000'::uuid),
  shift, name
);

create or replace function public.guard_cte_section() returns trigger
language plpgsql security definer set search_path = public as $$
declare g_no smallint;
begin
  if new.cte_subject_id is null then
    if tg_op = 'UPDATE' and old.cte_subject_id is not null then
      raise exception 'A CTE section cannot become a normal section';
    end if;
    return new;
  end if;
  if not public.is_cte_subject(new.cte_subject_id) then
    raise exception 'The subject of a CTE section must belong to the CTE department';
  end if;
  select number into g_no from public.grades where id = new.grade_id;
  if g_no not in (11, 12) then raise exception 'CTE exists only in Grades 11 and 12'; end if;
  if new.stream_id is not null then raise exception 'A CTE section has no Natural or Social Science stream'; end if;
  if new.capacity is null then raise exception 'A CTE section needs a capacity: the seats of a track are the capacity of its sections'; end if;
  if tg_op = 'UPDATE' and (new.cte_subject_id <> old.cte_subject_id or new.grade_id <> old.grade_id
                           or new.academic_year_id <> old.academic_year_id)
     and exists (select 1 from public.cte_placements where section_id = old.id) then
    raise exception 'The track, grade and year of a CTE section with students cannot be changed';
  end if;
  if tg_op = 'UPDATE' and new.capacity < old.capacity
     and (select count(*) from public.cte_placements where section_id = old.id) > new.capacity then
    raise exception 'The section already has more students than that capacity';
  end if;
  return new;
end $$;

-- A student's NORMAL section is never a CTE section (the CTE section is kept in cte_placements).
create or replace function public.guard_enrollment_not_cte() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.section_id is not null
     and exists (select 1 from public.sections where id = new.section_id and cte_subject_id is not null) then
    raise exception 'A CTE section cannot be the normal section of a student';
  end if;
  return new;
end $$;
create trigger enrollments_not_cte before insert or update of section_id on public.enrollments
for each row execute function public.guard_enrollment_not_cte();

-- ---------- 3. Choices and placements ----------
create table public.cte_choices (
  enrollment_id uuid primary key references public.enrollments(id) on delete cascade,
  ranks uuid[] not null check (array_length(ranks, 1) = 4),   -- track subject ids, 1st choice first
  entry_score numeric(5,2) check (entry_score between 0 and 100),  -- typed at registration, used when last year's marks are not in the system
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);

create table public.cte_placements (
  enrollment_id uuid primary key references public.enrollments(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete restrict,   -- the track; empty while unplaced
  section_id uuid references public.sections(id) on delete restrict,   -- the CTE section; empty while unplaced
  round smallint check (round between 0 and 4),                        -- 1-4 = which choice got the seat; 0 = Grade 12 keeps last year's track
  source text not null check (source in ('allocation', 'manual', 'unplaced')),
  draw_seed text,                                                       -- the seed of the repeatable random draw used for ties
  reason text,                                                          -- required for a manual change
  placed_by uuid references public.profiles(id),
  placed_at timestamptz not null default now(),
  check ((source = 'unplaced' and section_id is null and subject_id is null)
      or (source <> 'unplaced' and section_id is not null and subject_id is not null))
);
create index on public.cte_placements (section_id);

create trigger cte_sections_guard before insert or update on public.sections
for each row execute function public.guard_cte_section();

-- A section with CTE students cannot be deleted either (same message as normal sections).
create or replace function public.block_cte_section_delete() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.cte_placements where section_id = old.id) then
    raise exception 'This section has students and cannot be deleted';
  end if;
  return old;
end $$;
create trigger sections_block_cte_delete before delete on public.sections
for each row execute function public.block_cte_section_delete();

do $$
declare t text;
begin
  foreach t in array array['cte_choices', 'cte_placements']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format($f$create policy "%1$s read" on public.%1$s for select to authenticated
      using (public.has_role(array['system_admin','director','vice_director','registrar','unit_leader']::app_role[]))$f$, t);
    -- no write rule: everything is written by the functions below
    execute format('create trigger audit_%1$s after insert or update or delete on public.%1$s for each row execute function public.write_audit_log()', t);
  end loop;
end $$;

-- ---------- 4. Functions ----------
-- The four tracks in the student's order of preference (all four, no repeats). Grade 11 enrollments only.
create or replace function public.save_cte_choices(p_enrollment uuid, p_ranks uuid[], p_entry_score numeric default null)
returns void
language plpgsql security definer set search_path = public as $$
declare e record; g_no smallint; closed boolean; n_tracks int;
begin
  if not public.cte_staff() then raise exception 'Not allowed'; end if;
  select * into e from public.enrollments where id = p_enrollment;
  if e.id is null then raise exception 'Enrollment not found'; end if;
  select number into g_no from public.grades where id = e.grade_id;
  if g_no <> 11 then raise exception 'CTE choices are given in Grade 11 only (Grade 12 keeps the track)'; end if;
  select is_closed into closed from public.academic_years where id = e.academic_year_id;
  if closed then raise exception 'This academic year is closed'; end if;
  if e.status in ('withdrawn', 'graduated') then raise exception 'A withdrawn or graduated student has no CTE choice'; end if;
  if exists (select 1 from public.cte_placements where enrollment_id = p_enrollment and section_id is not null) then
    raise exception 'This student already has a CTE seat; change it with a manual placement and a reason';
  end if;
  select count(*) into n_tracks from public.subjects s join public.departments d on d.id = s.department_id where d.is_cte and s.is_active;
  if p_ranks is null or coalesce(array_length(p_ranks, 1), 0) <> n_tracks or n_tracks = 0
     or (select count(distinct r) from unnest(p_ranks) r) <> n_tracks
     or exists (select 1 from unnest(p_ranks) r where not public.is_cte_subject(r)) then
    raise exception 'Put every CTE track in order, once each (1 to %)', n_tracks;
  end if;
  if p_entry_score is not null and (p_entry_score < 0 or p_entry_score > 100) then
    raise exception 'The entry score must be between 0 and 100';
  end if;
  insert into public.cte_choices (enrollment_id, ranks, entry_score, updated_by)
  values (p_enrollment, p_ranks, p_entry_score, auth.uid())
  on conflict (enrollment_id) do update
    set ranks = excluded.ranks, entry_score = excluded.entry_score, updated_by = auth.uid(), updated_at = now();
end $$;

-- The track a student had in an earlier year (Grade 12 keeps it).
create or replace function public.cte_last_track(p_student uuid, p_year uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select p.subject_id
  from public.cte_placements p
  join public.enrollments pe on pe.id = p.enrollment_id
  join public.academic_years y on y.id = pe.academic_year_id
  where pe.student_id = p_student and pe.academic_year_id <> p_year and p.section_id is not null
    and y.year_ec < (select year_ec from public.academic_years where id = p_year)
  order by y.year_ec desc limit 1
$$;

-- Saves a whole allocation in ONE step, or nothing.
--   p_items:    [{enrollment_id, subject_id, section_id, round}]  students who got a seat
--   p_unplaced: [enrollment_id, ...]                              Grade 11 students who got no seat in any track they ranked
create or replace function public.apply_cte_allocation(p_items jsonb, p_unplaced jsonb default '[]'::jsonb, p_seed text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  it jsonb; uid text; e record; sec record; g_no smallint; ch record; rnd int; closed boolean;
  n_placed int := 0; n_unplaced int := 0; bad record; touched uuid[] := '{}';
begin
  if not public.cte_staff() then raise exception 'Not allowed'; end if;
  if jsonb_typeof(coalesce(p_items, '[]'::jsonb)) <> 'array' then raise exception 'Nothing to save'; end if;

  for it in select * from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    select * into e from public.enrollments where id = (it->>'enrollment_id')::uuid;
    select * into sec from public.sections where id = (it->>'section_id')::uuid;
    if e.id is null or sec.id is null then raise exception 'A student or a section was not found'; end if;
    select is_closed into closed from public.academic_years where id = e.academic_year_id;
    if closed then raise exception 'This academic year is closed'; end if;
    if e.status in ('withdrawn', 'graduated') then raise exception 'A withdrawn or graduated student cannot get a CTE seat'; end if;
    if sec.cte_subject_id is null or sec.cte_subject_id <> (it->>'subject_id')::uuid then
      raise exception 'The section does not belong to that track';
    end if;
    if sec.academic_year_id <> e.academic_year_id or sec.grade_id <> e.grade_id then
      raise exception 'The CTE section does not match the student''s year and grade';
    end if;
    if exists (select 1 from public.cte_placements where enrollment_id = e.id and section_id is not null) then
      raise exception 'A placement is final: a student who already has a CTE seat cannot be placed again here';
    end if;
    select number into g_no from public.grades where id = e.grade_id;
    rnd := coalesce((it->>'round')::int, -1);
    if g_no = 11 then
      select * into ch from public.cte_choices where enrollment_id = e.id;
      if ch.enrollment_id is null then raise exception 'A Grade 11 student has no CTE choice yet'; end if;
      if rnd < 1 or rnd > 4 or ch.ranks[rnd] is distinct from sec.cte_subject_id then
        raise exception 'The track does not match the choice of that round';
      end if;
    elsif g_no = 12 then
      if rnd <> 0 or public.cte_last_track(e.student_id, e.academic_year_id) is distinct from sec.cte_subject_id then
        raise exception 'A Grade 12 student keeps the track of last year';
      end if;
    else
      raise exception 'CTE exists only in Grades 11 and 12';
    end if;
    insert into public.cte_placements (enrollment_id, subject_id, section_id, round, source, draw_seed, placed_by)
    values (e.id, sec.cte_subject_id, sec.id, rnd, 'allocation', p_seed, auth.uid())
    on conflict (enrollment_id) do update
      set subject_id = excluded.subject_id, section_id = excluded.section_id, round = excluded.round, source = 'allocation',
          draw_seed = excluded.draw_seed, reason = null, placed_by = auth.uid(), placed_at = now();
    touched := touched || sec.id;
    n_placed := n_placed + 1;
  end loop;

  for uid in select jsonb_array_elements_text(coalesce(p_unplaced, '[]'::jsonb)) loop
    select * into e from public.enrollments where id = uid::uuid;
    if e.id is null then raise exception 'A student was not found'; end if;
    if exists (select 1 from public.cte_placements where enrollment_id = e.id and section_id is not null) then continue; end if;
    insert into public.cte_placements (enrollment_id, source, draw_seed, placed_by)
    values (e.id, 'unplaced', p_seed, auth.uid())
    on conflict (enrollment_id) do update set draw_seed = excluded.draw_seed, placed_by = auth.uid(), placed_at = now();
    n_unplaced := n_unplaced + 1;
  end loop;

  select s.name, s.capacity, count(p.enrollment_id) as cnt into bad
  from public.sections s join public.cte_placements p on p.section_id = s.id
  where s.id = any(touched)
  group by s.id, s.name, s.capacity having count(p.enrollment_id) > s.capacity limit 1;
  if found then raise exception 'Section % would have % students but its capacity is %', bad.name, bad.cnt, bad.capacity; end if;
  return jsonb_build_object('placed', n_placed, 'unplaced', n_unplaced);
end $$;

-- A manual placement or move. Needs a written reason; the section capacity still applies.
create or replace function public.cte_manual_place(p_enrollment uuid, p_section uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare e record; sec record; closed boolean; cnt int;
begin
  if not public.cte_staff() then raise exception 'Not allowed'; end if;
  if char_length(trim(coalesce(p_reason, ''))) < 5 then raise exception 'Write the reason (at least 5 characters)'; end if;
  select * into e from public.enrollments where id = p_enrollment;
  select * into sec from public.sections where id = p_section;
  if e.id is null or sec.id is null then raise exception 'A student or a section was not found'; end if;
  if sec.cte_subject_id is null then raise exception 'That is not a CTE section'; end if;
  select is_closed into closed from public.academic_years where id = e.academic_year_id;
  if closed then raise exception 'This academic year is closed'; end if;
  if e.status in ('withdrawn', 'graduated') then raise exception 'A withdrawn or graduated student cannot get a CTE seat'; end if;
  if sec.academic_year_id <> e.academic_year_id or sec.grade_id <> e.grade_id then
    raise exception 'The CTE section does not match the student''s year and grade';
  end if;
  select count(*) into cnt from public.cte_placements where section_id = sec.id and enrollment_id <> e.id;
  if cnt >= sec.capacity then raise exception 'Section % is full (capacity %). Raise the capacity or use another section', sec.name, sec.capacity; end if;
  insert into public.cte_placements (enrollment_id, subject_id, section_id, round, source, reason, placed_by)
  values (e.id, sec.cte_subject_id, sec.id, null, 'manual', trim(p_reason), auth.uid())
  on conflict (enrollment_id) do update
    set subject_id = excluded.subject_id, section_id = excluded.section_id, round = null, source = 'manual',
        reason = excluded.reason, placed_by = auth.uid(), placed_at = now();
end $$;

do $$
declare f text;
begin
  foreach f in array array['save_cte_choices(uuid, uuid[], numeric)', 'apply_cte_allocation(jsonb, jsonb, text)', 'cte_manual_place(uuid, uuid, text)']
  loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
