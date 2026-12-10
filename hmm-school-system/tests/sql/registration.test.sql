-- Registration by student type and CTE in Grade 12 (migration 018). Every check is an assertion.
\set ON_ERROR_STOP on

insert into auth.users (id, email) values
 ('a9100000-0000-0000-0000-000000000001', 'registrar@x'), ('a9100000-0000-0000-0000-000000000002', 'teacher@x');
update public.profiles set role = 'registrar' where id = 'a9100000-0000-0000-0000-000000000001';
update public.profiles set role = 'teacher'   where id = 'a9100000-0000-0000-0000-000000000002';

-- helper: registers one student as the registrar and returns the error text ('' when it worked)
create function pg_temp.reg(p_from text, p_grade int, p_status text, p_school text, p_prev_grade text, p_cert text, p_avg text, p_first text)
returns text language plpgsql as $$
declare yr uuid; g uuid; st uuid; r jsonb; stu jsonb;
begin
  select id into yr from public.academic_years where is_current;
  select id into g from public.grades where number = p_grade;
  select id into st from public.streams where code = case when p_grade <= 10 then 'general' else 'natural' end;
  stu := jsonb_build_object('first_name', p_first, 'father_name', 'Type', 'grandfather_name', 'Test', 'sex', 'male', 'date_of_birth', '2008-01-01',
                            'previous_school', p_school, 'previous_grade', p_prev_grade, 'transfer_certificate_no', p_cert, 'grade8_exam_result', p_avg);
  if p_from is not null then stu := stu || jsonb_build_object('came_from', p_from); end if;
  perform set_config('request.jwt.claim.sub', 'a9100000-0000-0000-0000-000000000001', true);
  execute 'set local role authenticated';
  begin
    r := public.register_student(jsonb_build_object('student', stu,
        'guardians', jsonb_build_array(jsonb_build_object('full_name', 'G', 'relationship', 'father', 'phone', '0911')),
        'enrollment', jsonb_build_object('academic_year_id', yr, 'grade_id', g, 'stream_id', st, 'status', p_status)));
    execute 'reset role';
    perform set_config('test.last', r->>'student_id', false);
    return '';
  exception when others then
    execute 'reset role';
    return sqlerrm;
  end;
end $$;

-- 1. a student from another school: school required; Grade 10 to 12 also needs the average -----------------------------
do $$
declare m text; s record;
begin
  m := pg_temp.reg('other_school', 10, 'transfer_in', '', '9', 'CERT-1', '70', 'NoSchool');
  assert m like '%previous school is required%', 'a student from another school needs the school, got: ' || m;

  m := pg_temp.reg('other_school', 10, 'transfer_in', 'Other High School', '9', 'CERT-2', '', 'NoAverage');
  assert m like '%average mark%required%', 'a transfer into Grade 10 needs the average, got: ' || m;

  m := pg_temp.reg('other_school', 10, 'transfer_in', 'Other High School', '9', 'CERT-3', '66', 'Transfer10');
  assert m = '', 'a complete transfer must be registered, got: ' || m;
  select * into s from public.students where id = current_setting('test.last')::uuid;
  assert s.came_from = 'other_school' and s.previous_school = 'Other High School' and s.grade8_exam_result = 66 and s.transfer_certificate_no = 'CERT-3',
         'the transfer data must be stored';

  m := pg_temp.reg('other_school', 9, 'new', 'Primary School 5', '8', '', '78', 'Grade9New');
  assert m = '', 'a new Grade 9 entrant with school and result must be registered, got: ' || m;
  m := pg_temp.reg('other_school', 9, 'new', 'Primary School 5', '8', '', '', 'Grade9NoResult');
  assert m like '%Grade 9 entrants need%', 'a Grade 9 entrant without the Grade 8 result must be refused, got: ' || m;
end $$;

-- 2. a student of this school: no previous school is kept; Grade 11 and 12 need the average -----------------------------
do $$
declare m text; s record;
begin
  m := pg_temp.reg('this_school', 10, 'promoted', 'A School It Should Not Keep', '9', 'X-1', '', 'Legacy10');
  assert m = '', 'a Grade 10 student of this school needs no average, got: ' || m;
  select * into s from public.students where id = current_setting('test.last')::uuid;
  assert s.came_from = 'this_school' and s.previous_school is null and s.previous_grade is null and s.transfer_certificate_no is null,
         'a student from this school must have no previous school stored';

  m := pg_temp.reg('this_school', 11, 'promoted', '', '', '', '', 'Legacy11NoAvg');
  assert m like '%average mark%required%', 'Grade 11 (CTE) needs the average, got: ' || m;
  m := pg_temp.reg('this_school', 11, 'promoted', '', '', '', '71.5', 'Legacy11');
  assert m = '', 'Grade 11 with the average must be registered, got: ' || m;
  select * into s from public.students where id = current_setting('test.last')::uuid;
  assert s.grade8_exam_result = 71.5, 'the average must be stored';
end $$;

-- 3. unknown types and old clients ----------------------------------------------------------------------------------
do $$
declare m text;
begin
  m := pg_temp.reg('martian', 10, 'promoted', '', '', '', '', 'Martian');
  assert m like '%Unknown student type%', 'an unknown type must be refused, got: ' || m;
  m := pg_temp.reg(null, 10, 'promoted', '', '', '', '', 'OldClient');
  assert m = '', 'a registration without a type behaves as before, got: ' || m;
end $$;

-- 4. the reason note on an enrollment ---------------------------------------------------------------------------------
do $$
declare e uuid;
begin
  select id into e from public.enrollments limit 1;
  update public.enrollments set entry_note = 'Enrolled in the same grade because the family asked' where id = e;
  assert (select entry_note from public.enrollments where id = e) like 'Enrolled in the same grade%', 'entry_note must be stored';
end $$;

-- 5. CTE in Grade 12 for a student with no track from last year ----------------------------------------------------------
do $$
declare yr uuid; g12 uuid; web uuid; con uuid; acc uuid; mkt uuid; m text; en uuid; en2 uuid; res jsonb; ok boolean;
        sec_web uuid := 'c9100000-0000-0000-0000-00000000000a'; sec_con uuid := 'c9100000-0000-0000-0000-00000000000b';
begin
  select id into yr from public.academic_years where is_current;
  select id into g12 from public.grades where number = 12;
  select id into web from public.subjects where code = 'CTE_WEB';  select id into con from public.subjects where code = 'CTE_CON';
  select id into acc from public.subjects where code = 'CTE_ACC';  select id into mkt from public.subjects where code = 'CTE_MKT';
  insert into public.sections (id, academic_year_id, grade_id, name, capacity, cte_subject_id) values
    (sec_web, yr, g12, 'A', 1, web), (sec_con, yr, g12, 'A', 1, con);

  m := pg_temp.reg('other_school', 12, 'transfer_in', 'Other High School', '11', 'CERT-12A', '88', 'Tr12A'); assert m = '', m;
  select id into en from public.enrollments where student_id = current_setting('test.last')::uuid;
  m := pg_temp.reg('other_school', 12, 'transfer_in', 'Other High School', '11', 'CERT-12B', '55', 'Tr12B'); assert m = '', m;
  select id into en2 from public.enrollments where student_id = current_setting('test.last')::uuid;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', 'a9100000-0000-0000-0000-000000000002', true);
  begin perform public.save_cte_choices(en, array[web, con, acc, mkt], 88); ok := false; exception when others then ok := true; end;
  assert ok, 'a teacher must not save CTE choices';
  perform set_config('request.jwt.claim.sub', 'a9100000-0000-0000-0000-000000000001', true);
  perform public.save_cte_choices(en,  array[web, con, acc, mkt], 88);
  perform public.save_cte_choices(en2, array[web, con, acc, mkt], 55);
  begin perform public.apply_cte_allocation(jsonb_build_array(jsonb_build_object('enrollment_id', en, 'section_id', sec_web, 'subject_id', web, 'round', 2)), '[]'::jsonb, 'seed');
        ok := false; exception when others then ok := true; end;
  assert ok, 'a placement that does not match the choice of its round must be refused';
  res := public.apply_cte_allocation(jsonb_build_array(
      jsonb_build_object('enrollment_id', en,  'section_id', sec_web, 'subject_id', web, 'round', 1),
      jsonb_build_object('enrollment_id', en2, 'section_id', sec_con, 'subject_id', con, 'round', 2)), '[]'::jsonb, 'seed');
  execute 'reset role';
  assert (select section_id from public.cte_placements where enrollment_id = en)  = sec_web, 'Tr12A must be in the Web section';
  assert (select section_id from public.cte_placements where enrollment_id = en2) = sec_con, 'Tr12B must be in the Construction section';

  m := pg_temp.reg('other_school', 12, 'transfer_in', 'Other High School', '11', 'CERT-12C', '90', 'Tr12C'); assert m = '', m;
  select id into en from public.enrollments where student_id = current_setting('test.last')::uuid;
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', 'a9100000-0000-0000-0000-000000000001', true);
  perform public.save_cte_choices(en, array[web, con, acc, mkt], 90);
  begin perform public.apply_cte_allocation(jsonb_build_array(jsonb_build_object('enrollment_id', en, 'section_id', sec_web, 'subject_id', web, 'round', 1)), '[]'::jsonb, 'seed');
        ok := false; exception when others then ok := true; end;
  execute 'reset role';
  assert ok, 'a section that is full must refuse another student';

  m := pg_temp.reg('other_school', 12, 'transfer_in', 'Other High School', '11', 'CERT-12D', '60', 'Tr12D'); assert m = '', m;
  select id into en from public.enrollments where student_id = current_setting('test.last')::uuid;
  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', 'a9100000-0000-0000-0000-000000000001', true);
  begin perform public.apply_cte_allocation(jsonb_build_array(jsonb_build_object('enrollment_id', en, 'section_id', sec_con, 'subject_id', con, 'round', 1)), '[]'::jsonb, 'seed');
        ok := false; exception when others then ok := true; end;
  execute 'reset role';
  assert ok, 'a Grade 12 student without a choice must not be placed';
end $$;
