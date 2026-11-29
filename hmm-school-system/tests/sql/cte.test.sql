-- CTE rules (migration 017). Every check is an assertion: a wrong result stops the run with an error.
\set ON_ERROR_STOP on

-- people ------------------------------------------------------------------------------------------------
insert into auth.users (id, email) values
 ('a8000000-0000-0000-0000-000000000001', 'admin@x'), ('a8000000-0000-0000-0000-000000000002', 'registrar@x'),
 ('a8000000-0000-0000-0000-000000000003', 'teacher@x'), ('a8000000-0000-0000-0000-000000000004', 'unit@x');
update public.profiles set role = 'system_admin' where id = 'a8000000-0000-0000-0000-000000000001';
update public.profiles set role = 'registrar'    where id = 'a8000000-0000-0000-0000-000000000002';
update public.profiles set role = 'teacher'      where id = 'a8000000-0000-0000-0000-000000000003';
update public.profiles set role = 'unit_leader'  where id = 'a8000000-0000-0000-0000-000000000004';

-- setup: Grade 11 natural science students, CTE sections ---------------------------------------------------
do $$
declare yr uuid; g10 uuid; g11 uuid; g12 uuid; nat uuid; r jsonb; web uuid; con uuid; acc uuid; mkt uuid; ok boolean;
begin
  select id into yr from public.academic_years where is_current;
  select id into g11 from public.grades where number = 11;
  select id into g12 from public.grades where number = 12;
  select id into g10 from public.grades where number = 10;
  select id into nat from public.streams where code = 'natural';
  select id into web from public.subjects where code = 'CTE_WEB';
  select id into con from public.subjects where code = 'CTE_CON';
  select id into acc from public.subjects where code = 'CTE_ACC';
  select id into mkt from public.subjects where code = 'CTE_MKT';

  -- 1. the CTE department and its four subjects exist; other subjects are not CTE
  assert (select count(*) from public.subjects s join public.departments d on d.id = s.department_id where d.is_cte) = 4, 'four CTE subjects expected';
  assert public.is_cte_subject(web) and not public.is_cte_subject((select id from public.subjects where code <> 'CTE_WEB' and department_id is null limit 1)),
         'is_cte_subject must tell CTE subjects from others';
  -- the CTE subjects are not in any grade_subjects list yet (part 2 does that)
  assert not exists (select 1 from public.grade_subjects where subject_id in (web, con, acc, mkt)), 'CTE subjects must not be in grade_subjects yet';

  -- 2. section rules
  begin insert into public.sections (academic_year_id, grade_id, name, capacity, cte_subject_id) values (yr, g10, 'A', 5, web); ok := false;
  exception when others then ok := true; end;
  assert ok, 'a CTE section in Grade 10 must be refused';
  begin insert into public.sections (academic_year_id, grade_id, stream_id, name, capacity, cte_subject_id) values (yr, g11, nat, 'A', 5, web); ok := false;
  exception when others then ok := true; end;
  assert ok, 'a CTE section with a stream must be refused';
  begin insert into public.sections (academic_year_id, grade_id, name, cte_subject_id) values (yr, g11, 'A', web); ok := false;
  exception when others then ok := true; end;
  assert ok, 'a CTE section without a capacity must be refused';
  begin insert into public.sections (academic_year_id, grade_id, name, capacity, cte_subject_id)
        values (yr, g11, 'A', 5, (select id from public.subjects where department_id is null limit 1)); ok := false;
  exception when others then ok := true; end;
  assert ok, 'a CTE section of a non-CTE subject must be refused';

  -- Web: A (2 seats) + B (1 seat) = 3 seats; Construction: A (1 seat); Accounting and Marketing: no section yet
  insert into public.sections (id, academic_year_id, grade_id, name, capacity, cte_subject_id) values
    ('c8000000-0000-0000-0000-00000000000a', yr, g11, 'A', 2, web),
    ('c8000000-0000-0000-0000-00000000000b', yr, g11, 'B', 1, web),
    ('c8000000-0000-0000-0000-00000000000c', yr, g11, 'A', 1, con);
  -- the same name for another track is allowed (unique index includes the track)
  insert into public.sections (id, academic_year_id, grade_id, name, capacity, cte_subject_id)
    values ('c8000000-0000-0000-0000-00000000000d', yr, g11, 'A', 4, acc);
  -- a normal section of Grade 11 natural science
  insert into public.sections (id, academic_year_id, grade_id, stream_id, name) values ('c8000000-0000-0000-0000-000000000001', yr, g11, nat, 'A');

  -- 5 Grade 11 students, enrolled without a section
  for i in 1..5 loop
    r := public._register_student(jsonb_build_object(
      'student', jsonb_build_object('first_name', 'Cte' || i, 'father_name', 'Test', 'grandfather_name', 'X', 'sex', 'male', 'date_of_birth', '2008-01-0' || i),
      'guardians', jsonb_build_array(jsonb_build_object('full_name', 'G', 'relationship', 'father', 'phone', '0911')),
      'enrollment', jsonb_build_object('academic_year_id', yr, 'grade_id', g11, 'stream_id', nat, 'status', 'new')));
    perform set_config('test.stu' || i, r->>'student_id', false);
    perform set_config('test.enr' || i, (select id::text from public.enrollments where student_id = (r->>'student_id')::uuid), false);
  end loop;
  perform set_config('test.web', web::text, false); perform set_config('test.con', con::text, false);
  perform set_config('test.acc', acc::text, false); perform set_config('test.mkt', mkt::text, false);
  perform set_config('test.g12', g12::text, false); perform set_config('test.yr', yr::text, false);
end $$;

-- 3. a student's normal section can never be a CTE section
do $$
declare ok boolean := false;
begin
  begin update public.enrollments set section_id = 'c8000000-0000-0000-0000-00000000000a' where id = current_setting('test.enr1')::uuid;
  exception when others then ok := true; end;
  assert ok, 'a CTE section must be refused as a normal section';
  update public.enrollments set section_id = 'c8000000-0000-0000-0000-000000000001' where id = current_setting('test.enr1')::uuid;  -- a normal one is fine
  update public.enrollments set section_id = null where id = current_setting('test.enr1')::uuid;
end $$;

-- 4. choices: who may save them, and what is valid
do $$
declare w uuid := current_setting('test.web')::uuid; c uuid := current_setting('test.con')::uuid;
        a uuid := current_setting('test.acc')::uuid; m uuid := current_setting('test.mkt')::uuid; ok boolean; i int;
begin
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', 'a8000000-0000-0000-0000-000000000003', true);   -- teacher
  ok := false;
  begin perform public.save_cte_choices(current_setting('test.enr1')::uuid, array[w, c, a, m]); exception when others then ok := true; end;
  assert ok, 'a teacher must not save CTE choices';

  perform set_config('request.jwt.claim.sub', 'a8000000-0000-0000-0000-000000000002', true);   -- registrar
  ok := false;
  begin perform public.save_cte_choices(current_setting('test.enr1')::uuid, array[w, c, a]); exception when others then ok := true; end;
  assert ok, 'fewer than four tracks must be refused';
  ok := false;
  begin perform public.save_cte_choices(current_setting('test.enr1')::uuid, array[w, w, a, m]); exception when others then ok := true; end;
  assert ok, 'a repeated track must be refused';
  ok := false;
  begin perform public.save_cte_choices(current_setting('test.enr1')::uuid, array[w, c, a, (select id from public.subjects where department_id is null limit 1)]); exception when others then ok := true; end;
  assert ok, 'a non-CTE subject must be refused';
  ok := false;
  begin perform public.save_cte_choices(current_setting('test.enr1')::uuid, array[w, c, a, m], 120); exception when others then ok := true; end;
  assert ok, 'an entry score above 100 must be refused';

  -- choices: 1 web>con>acc>mkt (score 90), 2 web>con>... (80), 3 web>acc... (70), 4 con>web... (60), 5 mkt>web... (no score)
  perform public.save_cte_choices(current_setting('test.enr1')::uuid, array[w, c, a, m], 90);
  perform public.save_cte_choices(current_setting('test.enr2')::uuid, array[w, c, a, m], 80);
  perform public.save_cte_choices(current_setting('test.enr3')::uuid, array[w, a, c, m], 70);
  perform public.save_cte_choices(current_setting('test.enr4')::uuid, array[c, w, a, m], 60);
  perform public.save_cte_choices(current_setting('test.enr5')::uuid, array[m, w, c, a]);
  perform public.save_cte_choices(current_setting('test.enr5')::uuid, array[m, w, c, a], 55);   -- saving again replaces it
  execute 'reset role';
  assert (select count(*) from public.cte_choices) = 5, 'five choices expected';
  assert (select entry_score from public.cte_choices where enrollment_id = current_setting('test.enr5')::uuid) = 55, 'the second save must replace the first';
end $$;

-- 5. allocation: wrong round, capacity, then a correct all-or-nothing save
do $$
declare ok boolean; e1 uuid := current_setting('test.enr1')::uuid; e2 uuid := current_setting('test.enr2')::uuid;
        e3 uuid := current_setting('test.enr3')::uuid; e4 uuid := current_setting('test.enr4')::uuid; e5 uuid := current_setting('test.enr5')::uuid;
        w uuid := current_setting('test.web')::uuid; c uuid := current_setting('test.con')::uuid; r jsonb;
        sa uuid := 'c8000000-0000-0000-0000-00000000000a'; sb uuid := 'c8000000-0000-0000-0000-00000000000b'; sc uuid := 'c8000000-0000-0000-0000-00000000000c';
begin
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', 'a8000000-0000-0000-0000-000000000002', true);   -- registrar

  ok := false;   -- student 4 ranked Construction first, so Web in round 1 does not match
  begin perform public.apply_cte_allocation(jsonb_build_array(jsonb_build_object('enrollment_id', e4, 'subject_id', w, 'section_id', sa, 'round', 1)));
  exception when others then ok := true; end;
  assert ok, 'a track that is not the choice of that round must be refused';

  ok := false;   -- Web section A has 2 seats: three students into it must fail as a whole
  begin perform public.apply_cte_allocation(jsonb_build_array(
      jsonb_build_object('enrollment_id', e1, 'subject_id', w, 'section_id', sa, 'round', 1),
      jsonb_build_object('enrollment_id', e2, 'subject_id', w, 'section_id', sa, 'round', 1),
      jsonb_build_object('enrollment_id', e3, 'subject_id', w, 'section_id', sa, 'round', 1)));
  exception when others then ok := true; end;
  assert ok, 'more students than seats must be refused';
  execute 'reset role';
  assert (select count(*) from public.cte_placements) = 0, 'a refused allocation must save nothing';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', 'a8000000-0000-0000-0000-000000000002', true);
  -- round 1: web A gets 1 and 2, web B gets 3; construction A gets 4 (round 1); student 5 (marketing first) has no seat anywhere
  r := public.apply_cte_allocation(
    jsonb_build_array(
      jsonb_build_object('enrollment_id', e1, 'subject_id', w, 'section_id', sa, 'round', 1),
      jsonb_build_object('enrollment_id', e2, 'subject_id', w, 'section_id', sa, 'round', 1),
      jsonb_build_object('enrollment_id', e3, 'subject_id', w, 'section_id', sb, 'round', 1),
      jsonb_build_object('enrollment_id', e4, 'subject_id', c, 'section_id', sc, 'round', 1)),
    jsonb_build_array(e5), 'seed-1');
  execute 'reset role';
  assert (r->>'placed')::int = 4 and (r->>'unplaced')::int = 1, 'four placed and one unplaced expected, got ' || r::text;
  assert (select count(*) from public.cte_placements where section_id is not null) = 4, 'four seats expected';
  assert (select source from public.cte_placements where enrollment_id = e5) = 'unplaced', 'student 5 must be listed as unplaced';
  assert (select count(*) from public.audit_log where table_name = 'cte_placements') >= 5, 'the placements must be in the audit log';

  -- a placement is final: placing student 1 again is refused
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', 'a8000000-0000-0000-0000-000000000002', true);
  ok := false;
  begin perform public.apply_cte_allocation(jsonb_build_array(jsonb_build_object('enrollment_id', e1, 'subject_id', w, 'section_id', sb, 'round', 1)));
  exception when others then ok := true; end;
  assert ok, 'a placement must be final';
  -- choices can no longer be changed once seated
  ok := false;
  begin perform public.save_cte_choices(e1, array[w, c, current_setting('test.acc')::uuid, current_setting('test.mkt')::uuid]); exception when others then ok := true; end;
  assert ok, 'choices of a seated student must not change';
  execute 'reset role';
end $$;

-- 6. a section with CTE students cannot be deleted or moved to another track; capacity cannot drop below the students
do $$
declare ok boolean;
begin
  ok := false;
  begin delete from public.sections where id = 'c8000000-0000-0000-0000-00000000000a'; exception when others then ok := true; end;
  assert ok, 'a CTE section with students must not be deleted';
  ok := false;
  begin update public.sections set capacity = 1 where id = 'c8000000-0000-0000-0000-00000000000a'; exception when others then ok := true; end;
  assert ok, 'capacity must not go below the number of students';
  ok := false;
  begin update public.sections set cte_subject_id = current_setting('test.acc')::uuid where id = 'c8000000-0000-0000-0000-00000000000a'; exception when others then ok := true; end;
  assert ok, 'the track of a section with students must not change';
  delete from public.sections where id = 'c8000000-0000-0000-0000-00000000000d';   -- an empty one can go
end $$;

-- 7. manual placement: reason, capacity, then the unplaced student gets a seat
do $$
declare ok boolean; e5 uuid := current_setting('test.enr5')::uuid;
begin
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', 'a8000000-0000-0000-0000-000000000002', true);
  ok := false;
  begin perform public.cte_manual_place(e5, 'c8000000-0000-0000-0000-00000000000c', ''); exception when others then ok := true; end;
  assert ok, 'a manual placement needs a reason';
  ok := false;   -- construction A (1 seat) is full
  begin perform public.cte_manual_place(e5, 'c8000000-0000-0000-0000-00000000000c', 'Director asked'); exception when others then ok := true; end;
  assert ok, 'a full section must refuse a manual placement';
  -- raise the capacity, then place
  execute 'reset role';
  update public.sections set capacity = 2 where id = 'c8000000-0000-0000-0000-00000000000c';
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', 'a8000000-0000-0000-0000-000000000002', true);
  perform public.cte_manual_place(e5, 'c8000000-0000-0000-0000-00000000000c', 'Director asked');
  execute 'reset role';
  assert (select source from public.cte_placements where enrollment_id = e5) = 'manual', 'the placement must be manual';
  assert (select reason from public.cte_placements where enrollment_id = e5) = 'Director asked', 'the reason must be stored';
  assert not exists (select 1 from public.cte_placements where source = 'unplaced'), 'nobody is unplaced any more';
end $$;

-- 8. Grade 12 keeps last year's track
do $$
declare yr uuid := current_setting('test.yr')::uuid; g12 uuid := current_setting('test.g12')::uuid; nat uuid; ny uuid; r jsonb; e12 uuid; ok boolean;
        w uuid := current_setting('test.web')::uuid; c uuid := current_setting('test.con')::uuid; y_next int;
begin
  select id into nat from public.streams where code = 'natural';
  select year_ec + 1 into y_next from public.academic_years where id = yr;
  insert into public.academic_years (year_ec, label) values (y_next, y_next || ' E.C.') returning id into ny;
  insert into public.sections (id, academic_year_id, grade_id, name, capacity, cte_subject_id) values
    ('c8000000-0000-0000-0000-0000000000a1', ny, g12, 'A', 3, w), ('c8000000-0000-0000-0000-0000000000a2', ny, g12, 'A', 3, c);
  -- student 1 (web last year) becomes Grade 12 next year
  insert into public.enrollments (student_id, academic_year_id, grade_id, stream_id, status)
  values (current_setting('test.stu1')::uuid, ny, g12, nat, 'promoted') returning id into e12;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', 'a8000000-0000-0000-0000-000000000002', true);
  ok := false;   -- construction is not his track
  begin perform public.apply_cte_allocation(jsonb_build_array(jsonb_build_object('enrollment_id', e12, 'subject_id', c, 'section_id', 'c8000000-0000-0000-0000-0000000000a2', 'round', 0)));
  exception when others then ok := true; end;
  assert ok, 'Grade 12 must keep last year''s track';
  ok := false;   -- Grade 12 has no choices to save
  begin perform public.save_cte_choices(e12, array[w, c, current_setting('test.acc')::uuid, current_setting('test.mkt')::uuid]); exception when others then ok := true; end;
  assert ok, 'Grade 12 has no CTE choice';
  r := public.apply_cte_allocation(jsonb_build_array(jsonb_build_object('enrollment_id', e12, 'subject_id', w, 'section_id', 'c8000000-0000-0000-0000-0000000000a1', 'round', 0)));
  execute 'reset role';
  assert (r->>'placed')::int = 1, 'the Grade 12 student must be placed in his track';
end $$;

-- 9. who can read and write the tables directly
do $$
declare n int; ok boolean;
begin
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', 'a8000000-0000-0000-0000-000000000003', true);   -- teacher
  select count(*) into n from public.cte_placements;
  assert n = 0, 'a teacher must not read CTE placements';
  select count(*) into n from public.cte_choices;
  assert n = 0, 'a teacher must not read CTE choices';
  perform set_config('request.jwt.claim.sub', 'a8000000-0000-0000-0000-000000000004', true);   -- unit leader reads
  select count(*) into n from public.cte_placements;
  assert n >= 4, 'a unit leader reads CTE placements';
  perform set_config('request.jwt.claim.sub', 'a8000000-0000-0000-0000-000000000002', true);   -- registrar cannot write directly
  ok := false;
  begin update public.cte_placements set reason = 'x'; exception when others then ok := true; end;
  if not ok then
    -- an update that touches no row (row security hides it from writing) also counts as refused
    ok := not exists (select 1 from public.cte_placements where reason = 'x');
  end if;
  assert ok, 'direct writes must not work';
  execute 'reset role';
end $$;
