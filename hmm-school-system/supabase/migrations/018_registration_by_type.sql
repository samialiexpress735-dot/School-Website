-- =====================================================================
-- Registration by student type (blueprint 4.3.1). Run AFTER 001-017, once.
--
--  1. students.came_from: 'this_school' (studied here before) or 'other_school' (new Grade 9 entrant or a transfer).
--     A student from another school must have a previous school; a student from this school has none (it is not stored).
--  2. The average mark of the last grade completed is required where the system has no marks to read:
--     from another school into Grade 10 to 12, and a student of this school who is not in the system into Grade 11 and 12.
--     In Grade 11 and 12 that same number is the CTE entry score (no second typing).
--  3. enrollments.entry_note: the written reason when a returning student is enrolled differently from the suggestion.
--  4. CTE in Grade 12 for a student who has no track from last year (a transfer, or a student not in the system):
--     the student ranks the four tracks and competes for the seats left after the students who keep their track.
-- Old records keep came_from empty and are not affected.
-- =====================================================================

alter table public.students add column came_from text check (came_from in ('this_school', 'other_school'));
alter table public.enrollments add column entry_note text;

-- ---------- registration: the same function as before plus the type rules ----------
create or replace function public._register_student(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  s jsonb := p->'student';
  e jsonb := p->'enrollment';
  g jsonb;
  v_student uuid; v_code text; v_guardian uuid; v_dob date;
  v_any_phone boolean := false; v_primary_set boolean := false; n int := 0;
  v_from text := nullif(trim(coalesce(s->>'came_from', '')), ''); v_gno smallint;
begin
  if s is null or jsonb_typeof(s) <> 'object' then raise exception 'Missing student data'; end if;
  if coalesce(trim(s->>'first_name'), '') = '' or coalesce(trim(s->>'father_name'), '') = ''
     or coalesce(trim(s->>'grandfather_name'), '') = '' then
    raise exception 'First, father''s and grandfather''s names are required';
  end if;
  if (s->>'sex') is null or (s->>'sex') not in ('male', 'female') then raise exception 'Sex is required'; end if;
  begin v_dob := (s->>'date_of_birth')::date; exception when others then v_dob := null; end;
  if v_dob is null or v_dob < date '1970-01-01' or v_dob > current_date then
    raise exception 'A valid date of birth is required';
  end if;
  if v_from is not null and v_from not in ('this_school', 'other_school') then
    raise exception 'Unknown student type';
  end if;
  -- A student from another school must say which school. A student who studied here has no previous school.
  if v_from = 'other_school' and coalesce(trim(s->>'previous_school'), '') = '' then
    raise exception 'The previous school is required for a student from another school';
  end if;
  -- The average mark of the last grade completed is typed once for a student who has no marks in this system:
  -- from another school (Grade 10 to 12), or a student of this school who is not in the system (Grade 11 and 12, for CTE).
  if v_from is not null and e is not null and jsonb_typeof(e) = 'object' and coalesce(e->>'grade_id', '') <> '' then
    select number into v_gno from public.grades where id = (e->>'grade_id')::uuid;
    if ((v_from = 'other_school' and v_gno >= 10) or (v_from = 'this_school' and v_gno >= 11))
       and nullif(s->>'grade8_exam_result', '') is null then
      raise exception 'The average mark of the last grade completed is required';
    end if;
  end if;
  if jsonb_typeof(p->'guardians') is distinct from 'array' or jsonb_array_length(p->'guardians') = 0 then
    raise exception 'At least one guardian is required';
  end if;
  for g in select * from jsonb_array_elements(p->'guardians') loop
    if coalesce(trim(g->>'full_name'), '') = '' or coalesce(trim(g->>'relationship'), '') = '' then
      raise exception 'Every guardian needs a name and a relationship';
    end if;
    if coalesce(trim(g->>'phone'), '') <> '' then v_any_phone := true; end if;
  end loop;
  if not v_any_phone then raise exception 'At least one guardian needs a phone number'; end if;

  insert into public.students (
    first_name, father_name, grandfather_name, first_name_am, father_name_am, grandfather_name_am,
    sex, date_of_birth, date_of_birth_ec, place_of_birth, nationality, mother_full_name, health_condition,
    region, zone, woreda, kebele, house_number, phone,
    previous_school, previous_grade, transfer_certificate_no, grade8_exam_result, documents, student_code, came_from
  ) values (
    trim(s->>'first_name'), trim(s->>'father_name'), trim(s->>'grandfather_name'),
    nullif(trim(s->>'first_name_am'), ''), nullif(trim(s->>'father_name_am'), ''), nullif(trim(s->>'grandfather_name_am'), ''),
    (s->>'sex')::sex_type, v_dob, nullif(trim(s->>'date_of_birth_ec'), ''),
    nullif(trim(s->>'place_of_birth'), ''), coalesce(nullif(trim(s->>'nationality'), ''), 'Ethiopian'),
    nullif(trim(s->>'mother_full_name'), ''), nullif(trim(s->>'health_condition'), ''),
    nullif(trim(s->>'region'), ''), nullif(trim(s->>'zone'), ''), nullif(trim(s->>'woreda'), ''),
    nullif(trim(s->>'kebele'), ''), nullif(trim(s->>'house_number'), ''), nullif(trim(s->>'phone'), ''),
    case when v_from = 'this_school' then null else nullif(trim(s->>'previous_school'), '') end,
    case when v_from = 'this_school' then null else nullif(trim(s->>'previous_grade'), '') end,
    case when v_from = 'this_school' then null else nullif(trim(s->>'transfer_certificate_no'), '') end,
    nullif(s->>'grade8_exam_result', '')::numeric,
    coalesce(s->'documents', '{}'::jsonb), 'pending', v_from
  ) returning id, student_code into v_student, v_code;

  for g in select * from jsonb_array_elements(p->'guardians') loop
    n := n + 1;
    v_guardian := nullif(g->>'id', '')::uuid;
    if v_guardian is null and coalesce(trim(g->>'phone'), '') <> '' then
      select id into v_guardian from public.guardians
        where phone = trim(g->>'phone') and lower(trim(full_name)) = lower(trim(g->>'full_name')) limit 1;
    end if;
    if v_guardian is null then
      insert into public.guardians (full_name, phone, occupation, address)
      values (trim(g->>'full_name'), nullif(trim(g->>'phone'), ''), nullif(trim(g->>'occupation'), ''), nullif(trim(g->>'address'), ''))
      returning id into v_guardian;
    end if;
    insert into public.student_guardians (student_id, guardian_id, relationship, is_primary, is_emergency_contact)
    values (v_student, v_guardian, trim(g->>'relationship'),
            coalesce((g->>'is_primary')::boolean, false) and not v_primary_set,
            coalesce((g->>'is_emergency_contact')::boolean, false))
    on conflict (student_id, guardian_id) do nothing;
    if coalesce((g->>'is_primary')::boolean, false) then v_primary_set := true; end if;
  end loop;
  if not v_primary_set then
    update public.student_guardians set is_primary = true
    where student_id = v_student and guardian_id = (select guardian_id from public.student_guardians where student_id = v_student limit 1);
  end if;

  if e is not null and jsonb_typeof(e) = 'object' and coalesce(e->>'academic_year_id', '') <> '' then
    insert into public.enrollments (student_id, academic_year_id, grade_id, section_id, stream_id, status)
    values (v_student, (e->>'academic_year_id')::uuid, (e->>'grade_id')::uuid,
            nullif(e->>'section_id', '')::uuid, nullif(e->>'stream_id', '')::uuid,
            coalesce(nullif(e->>'status', ''), 'new')::enrollment_status);
  end if;
  return jsonb_build_object('student_id', v_student, 'student_code', v_code);
end $$;

-- ---------- CTE choices also for a Grade 12 student without a track from last year ----------
create or replace function public.save_cte_choices(p_enrollment uuid, p_ranks uuid[], p_entry_score numeric default null)
returns void
language plpgsql security definer set search_path = public as $$
declare e record; g_no smallint; closed boolean; n_tracks int;
begin
  if not public.cte_staff() then raise exception 'Not allowed'; end if;
  select * into e from public.enrollments where id = p_enrollment;
  if e.id is null then raise exception 'Enrollment not found'; end if;
  select number into g_no from public.grades where id = e.grade_id;
  if g_no not in (11, 12) then raise exception 'CTE exists only in Grades 11 and 12'; end if;
  if g_no = 12 and public.cte_last_track(e.student_id, e.academic_year_id) is not null then
    raise exception 'A Grade 12 student keeps the track of last year';
  end if;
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

-- ---------- the allocation saves Grade 12 students without a track by the rounds ----------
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
      if public.cte_last_track(e.student_id, e.academic_year_id) is not null then
        -- keeps last year's track
        if rnd <> 0 or public.cte_last_track(e.student_id, e.academic_year_id) is distinct from sec.cte_subject_id then
          raise exception 'A Grade 12 student keeps the track of last year';
        end if;
      else
        -- a transfer, or a student with no track in the system: placed by the rounds like Grade 11
        select * into ch from public.cte_choices where enrollment_id = e.id;
        if ch.enrollment_id is null then raise exception 'A Grade 12 student without a track from last year has no CTE choice yet'; end if;
        if rnd < 1 or rnd > 4 or ch.ranks[rnd] is distinct from sec.cte_subject_id then
          raise exception 'The track does not match the choice of that round';
        end if;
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
