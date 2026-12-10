-- Update 24: remove Business (BUS) and Technical Drawing (TD) from the subject catalogue. Run once, after 001-018.
-- They are not in the national new-curriculum list for Grades 9 to 12 (blueprint 4.5) and update 006 had only switched them off.
-- A subject that is still used (teacher assignments, mark structures, attendance, CTE) is NOT deleted: it stays switched off and
-- a notice says so, so no school record is ever lost. The subject screens no longer list switched-off subjects.
do $$
declare s record; used boolean;
begin
  for s in select id, code from public.subjects where code in ('BUS', 'TD') loop
    used := exists (select 1 from public.teacher_assignments where subject_id = s.id)
         or exists (select 1 from public.assessment_structures where subject_id = s.id)
         or exists (select 1 from public.attendance where subject_id = s.id)
         or exists (select 1 from public.sections where cte_subject_id = s.id)
         or exists (select 1 from public.cte_placements where subject_id = s.id);
    if used then
      update public.subjects set is_active = false where id = s.id;
      raise notice 'Subject % is still used, so it was kept (switched off), not deleted', s.code;
    else
      delete from public.subjects where id = s.id;   -- its grade_subjects rows go with it (on delete cascade)
    end if;
  end loop;
end $$;
