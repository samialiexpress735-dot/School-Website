-- Student PIN rules (migration 016). Every check is an assertion: a wrong result stops the run with an error.
\set ON_ERROR_STOP on

-- people ------------------------------------------------------------------------------------------------
insert into auth.users (id, email) values
 ('a7000000-0000-0000-0000-000000000001', 'admin@x'), ('a7000000-0000-0000-0000-000000000002', 'registrar@x'),
 ('a7000000-0000-0000-0000-000000000003', 'homeroom@x'), ('a7000000-0000-0000-0000-000000000004', 'teacher@x'),
 ('a7000000-0000-0000-0000-000000000005', 'director@x'), ('a7000000-0000-0000-0000-000000000006', 'unit@x');
update public.profiles set role = 'system_admin' where id = 'a7000000-0000-0000-0000-000000000001';
update public.profiles set role = 'registrar'    where id = 'a7000000-0000-0000-0000-000000000002';
update public.profiles set role = 'teacher'      where id in ('a7000000-0000-0000-0000-000000000003', 'a7000000-0000-0000-0000-000000000004');
update public.profiles set role = 'director'     where id = 'a7000000-0000-0000-0000-000000000005';
update public.profiles set role = 'unit_leader'  where id = 'a7000000-0000-0000-0000-000000000006';
insert into public.staff (id, profile_id, first_name, father_name, sex) values
 ('b7000000-0000-0000-0000-000000000003', 'a7000000-0000-0000-0000-000000000003', 'Home', 'Room', 'female'),
 ('b7000000-0000-0000-0000-000000000004', 'a7000000-0000-0000-0000-000000000004', 'Other', 'Teacher', 'male');

-- a section with a homeroom teacher, and two students in it / one outside -------------------------------------
do $$
declare yr uuid; g9 uuid; gen uuid; r jsonb;
begin
  select id into yr from public.academic_years where is_current;
  select id into g9 from public.grades where number = 9;
  select id into gen from public.streams where code = 'general';
  insert into public.sections (id, academic_year_id, grade_id, stream_id, name, homeroom_staff_id)
  values ('c7000000-0000-0000-0000-000000000001', yr, g9, gen, 'A', 'b7000000-0000-0000-0000-000000000003');
  for i in 1..2 loop
    r := public._register_student(jsonb_build_object(
      'student', jsonb_build_object('first_name', 'Pin' || i, 'father_name', 'Test', 'grandfather_name', 'X', 'sex', 'male',
                                    'date_of_birth', '2010-01-0' || i, 'previous_school', 'P', 'grade8_exam_result', '70'),
      'guardians', jsonb_build_array(jsonb_build_object('full_name', 'G', 'relationship', 'father', 'phone', '0911')),
      'enrollment', jsonb_build_object('academic_year_id', yr, 'grade_id', g9, 'stream_id', gen, 'status', 'new',
                                       'section_id', case when i = 1 then 'c7000000-0000-0000-0000-000000000001' else null end)));
    perform set_config('test.student' || i, r->>'student_id', false);
  end loop;
end $$;

-- 1. the PIN is 6 digits, always the same for the same student, different between students ---------------------------
do $$
declare s1 uuid := current_setting('test.student1')::uuid; s2 uuid := current_setting('test.student2')::uuid; a text; b text; c text;
begin
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', 'a7000000-0000-0000-0000-000000000002', true);   -- registrar
  a := public.student_pin(s1); b := public.student_pin(s1); c := public.student_pin(s2);
  execute 'reset role';
  assert a ~ '^[0-9]{6}$', 'PIN must be 6 digits, got ' || a;
  assert a = b, 'the same student must always get the same PIN';
  assert a <> c, 'two students should not share a PIN';
end $$;

-- 2. spread: 3000 students give almost all different PINs, all 6 digits --------------------------------------------
do $$
declare n int; bad int;
begin
  select count(distinct p), count(*) filter (where p !~ '^[0-9]{6}$') into n, bad
  from (select private.pin_for(gen_random_uuid(), 1) p from generate_series(1, 3000)) x;
  assert bad = 0, 'every PIN must have 6 digits';
  assert n > 2800, 'PINs should be well spread, got only ' || n || ' different out of 3000';
end $$;

-- 3. who can see a PIN -----------------------------------------------------------------------------------------------
do $$
declare s1 uuid := current_setting('test.student1')::uuid; s2 uuid := current_setting('test.student2')::uuid; uid text; ok boolean; n int;
begin
  foreach uid in array array['a7000000-0000-0000-0000-000000000001', 'a7000000-0000-0000-0000-000000000002', 'a7000000-0000-0000-0000-000000000005'] loop
    execute 'set local role authenticated';
    perform set_config('request.jwt.claim.sub', uid, true);
    assert public.student_pin(s1) is not null, 'admin, registrar and director must see the PIN';
    execute 'reset role';
  end loop;

  -- the homeroom teacher sees it for a student placed in their section, not for a student without a section
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', 'a7000000-0000-0000-0000-000000000003', true);
  assert public.student_pin(s1) is not null, 'the homeroom teacher must see the PIN of their own section';
  begin perform public.student_pin(s2); ok := false; exception when others then ok := true; end;
  assert ok, 'the homeroom teacher must not see the PIN of a student outside their section';
  execute 'reset role';

  -- other teachers and unit leaders never see it
  foreach uid in array array['a7000000-0000-0000-0000-000000000004', 'a7000000-0000-0000-0000-000000000006'] loop
    execute 'set local role authenticated';
    perform set_config('request.jwt.claim.sub', uid, true);
    begin perform public.student_pin(s1); ok := false; exception when others then ok := true; end;
    assert ok, 'another teacher or a unit leader must not see a PIN';
    select count(*) into n from public.students_pins(array[s1, s2]);
    assert n = 0, 'the batch function must leave out students the caller may not see';
    execute 'reset role';
  end loop;

  -- batch: the registrar gets both, the homeroom teacher only the one in their section
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', 'a7000000-0000-0000-0000-000000000002', true);
  select count(*) into n from public.students_pins(array[s1, s2]); assert n = 2, 'registrar batch should return 2';
  perform set_config('request.jwt.claim.sub', 'a7000000-0000-0000-0000-000000000003', true);
  select count(*) into n from public.students_pins(array[s1, s2]); assert n = 1, 'homeroom batch should return 1';
  execute 'reset role';
end $$;

-- 4. visitors who are not signed in, and the secret key ---------------------------------------------------------------
do $$
declare s1 uuid := current_setting('test.student1')::uuid; ok boolean;
begin
  execute 'set local role anon';
  begin perform public.student_pin(s1); ok := false; exception when others then ok := true; end;
  assert ok, 'a visitor must not be able to call student_pin';
  begin perform public.students_pins(array[s1]); ok := false; exception when others then ok := true; end;
  assert ok, 'a visitor must not be able to call students_pins';
  begin perform public.reissue_student_pin(s1, 'a visitor tries'); ok := false; exception when others then ok := true; end;
  assert ok, 'a visitor must not be able to reissue';
  execute 'reset role';

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', 'a7000000-0000-0000-0000-000000000001', true);
  begin perform 1 from private.secrets; ok := false; exception when others then ok := true; end;
  assert ok, 'nobody signed in may read the secret key table';
  begin perform private.pin_for(s1, 1); ok := false; exception when others then ok := true; end;
  assert ok, 'nobody signed in may call the private PIN function';
  begin perform private.pin_matches(s1, '123456'); ok := false; exception when others then ok := true; end;
  assert ok, 'nobody signed in may call the private PIN check';
  execute 'reset role';
end $$;

-- 5. reissue ---------------------------------------------------------------------------------------------------------
do $$
declare s1 uuid := current_setting('test.student1')::uuid; old text; new1 text; new2 text; ok boolean; code_before text; code_after text; n int; v int;
begin
  select student_code into code_before from public.students where id = s1;
  old := private.pin_for(s1, 1);

  execute 'set local role authenticated';
  -- teachers cannot reissue
  perform set_config('request.jwt.claim.sub', 'a7000000-0000-0000-0000-000000000003', true);
  begin perform public.reissue_student_pin(s1, 'teacher tries it'); ok := false; exception when others then ok := true; end;
  assert ok, 'a teacher must not reissue a PIN';
  -- a real reason is required
  perform set_config('request.jwt.claim.sub', 'a7000000-0000-0000-0000-000000000002', true);
  begin perform public.reissue_student_pin(s1, ' no '); ok := false; exception when others then ok := true; end;
  assert ok, 'a reissue without a real reason must be refused';
  -- the version cannot be changed directly
  begin update public.students set pin_version = pin_version + 1 where id = s1; ok := false; exception when others then ok := true; end;
  assert ok, 'the PIN version must not be changeable except through reissue';
  execute 'reset role';
  select pin_version into v from public.students where id = s1;
  assert v = 1, 'nothing should have changed so far';

  -- the registrar reissues with a reason
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', 'a7000000-0000-0000-0000-000000000002', true);
  new1 := public.reissue_student_pin(s1, 'The parent lost the card');
  assert new1 ~ '^[0-9]{6}$', 'reissue must return a 6-digit PIN';
  assert new1 <> old, 'the new PIN must differ from the old one';
  assert public.student_pin(s1) = new1, 'student_pin must now show the new PIN';
  execute 'reset role';

  assert private.pin_matches(s1, new1), 'the new PIN must match';
  assert not private.pin_matches(s1, old), 'the old PIN must stop working';
  assert not private.pin_matches(s1, null) and not private.pin_matches(s1, ''), 'empty PIN never matches';
  assert private.pin_matches(s1, ' ' || new1 || ' '), 'spaces around a typed PIN are ignored';

  -- the director can reissue again (a second time)
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', 'a7000000-0000-0000-0000-000000000005', true);
  new2 := public.reissue_student_pin(s1, 'Director reissued for the new year');
  execute 'reset role';
  assert new2 <> new1 and not private.pin_matches(s1, new1) and private.pin_matches(s1, new2), 'second reissue replaces the first';

  -- the student ID did not change; the other student's PIN did not change
  select student_code into code_after from public.students where id = s1;
  assert code_before = code_after, 'reissuing a PIN must not change the student ID';
  assert private.pin_matches(current_setting('test.student2')::uuid, private.pin_for(current_setting('test.student2')::uuid, 1)), 'other students are untouched';

  -- the record of reissues: who and why; readable by the registrar, not by teachers; the PIN itself is not in it
  select count(*) into n from public.pin_events where student_id = s1 and action = 'reissued';
  assert n = 2, 'two reissues must be recorded, got ' || n;
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', 'a7000000-0000-0000-0000-000000000002', true);
  select count(*) into n from public.pin_events; assert n = 2, 'the registrar can read the reissue record';
  perform set_config('request.jwt.claim.sub', 'a7000000-0000-0000-0000-000000000004', true);
  select count(*) into n from public.pin_events; assert n = 0, 'a teacher cannot read the reissue record';
  begin insert into public.pin_events (student_id, action, from_version, to_version, reason) values (s1, 'reissued', 1, 2, 'sneaky insert'); ok := false; exception when others then ok := true; end;
  assert ok, 'nobody can write the reissue record directly';
  execute 'reset role';

  -- the audit log shows the version change
  select count(*) into n from public.audit_log where table_name = 'students' and record_id = s1::text and (new_data->>'pin_version')::int = 3;
  assert n >= 1, 'the audit log must show the version change';
end $$;
