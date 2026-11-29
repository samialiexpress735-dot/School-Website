// CTE (blueprint 4.12): loading helpers for the CTE screens.
import { supabase } from "./supabase.js";
import { fetchAll, fetchIn } from "./marksData.js";
import { loadReport } from "./reportsData.js";

const STUDENT_FIELDS = "student_code,sex,first_name,father_name,grandfather_name,first_name_am,father_name_am,grandfather_name_am";

// The CTE department and its tracks (the subjects of the department).
export async function loadCteTracks() {
  const d = await supabase.from("departments").select("id,name,name_am").eq("is_cte", true).maybeSingle();
  if (d.error) return { data: null, error: d.error };
  if (!d.data) return { data: { department: null, tracks: [] }, error: null };
  const s = await supabase.from("subjects").select("*").eq("department_id", d.data.id).eq("is_active", true).order("code");
  if (s.error) return { data: null, error: s.error };
  return { data: { department: d.data, tracks: s.data }, error: null };
}

// CTE sections of a year (all grades), with how many students sit in each.
export async function loadCteSections(yearId) {
  const r = await fetchAll(() => supabase.from("sections").select("*").eq("academic_year_id", yearId).not("cte_subject_id", "is", null));
  if (r.error) return r;
  const ids = r.data.map((s) => s.id);
  const p = ids.length ? await fetchIn("cte_placements", "section_id", ids, "enrollment_id,section_id") : { data: [] };
  if (p.error) return p;
  const count = new Map();
  p.data.forEach((x) => count.set(x.section_id, (count.get(x.section_id) || 0) + 1));
  return { data: r.data.map((s) => ({ ...s, placed: count.get(s.id) || 0 })), error: null };
}

// Students of one grade in one year with their CTE choice and placement. Withdrawn students are left out.
export async function loadCteStudents({ yearId, gradeId }) {
  const en = await fetchAll(() =>
    supabase.from("enrollments").select(`id,student_id,status,stream_id,students(${STUDENT_FIELDS})`).eq("academic_year_id", yearId).eq("grade_id", gradeId)
  );
  if (en.error) return en;
  const list = en.data.filter((e) => e.status !== "withdrawn" && e.status !== "graduated");
  const ids = list.map((e) => e.id);
  const [c, p] = await Promise.all([fetchIn("cte_choices", "enrollment_id", ids), fetchIn("cte_placements", "enrollment_id", ids)]);
  const bad = [c, p].find((r) => r.error);
  if (bad) return bad;
  const choices = new Map(c.data.map((x) => [x.enrollment_id, x]));
  const placements = new Map(p.data.map((x) => [x.enrollment_id, x]));
  return { data: { enrollments: list, choices, placements }, error: null };
}

// Last year's overall yearly average of each student (the mark that ranks them), from the same calculation as the reports.
// Returns Map studentId -> { overall, complete }. Students with no enrollment or marks last year are simply missing from the map.
export async function loadLastYearScores({ refData, yearId, studentIds }) {
  const thisYear = refData.years.find((y) => y.id === yearId);
  const prev = refData.years.filter((y) => thisYear && y.year_ec < thisYear.year_ec).sort((a, b) => b.year_ec - a.year_ec)[0];
  if (!prev || studentIds.length === 0) return { data: new Map(), error: null };
  const en = await fetchIn("enrollments", "student_id", studentIds, "id,student_id,grade_id,academic_year_id,status");
  if (en.error) return en;
  const grades = [...new Set(en.data.filter((e) => e.academic_year_id === prev.id).map((e) => e.grade_id))];
  if (grades.length === 0) return { data: new Map(), error: null };
  const gs = await fetchAll(() => supabase.from("grade_subjects").select("*").eq("academic_year_id", prev.id));
  if (gs.error) return gs;
  const wanted = new Set(studentIds);
  const out = new Map();
  for (const gradeId of grades) {
    const rep = await loadReport({ refData, gradeSubjects: gs.data, yearId: prev.id, gradeId });
    if (rep.error) return { data: null, error: rep.error };
    for (const g of rep.data.groups) {
      for (const row of g.report.rows) {
        if (wanted.has(row.enrollment.student_id)) out.set(row.enrollment.student_id, { overall: row.overall, complete: row.complete });
      }
    }
  }
  return { data: out, error: null };
}

// The track a student had last year (Grade 12 keeps it). Returns Map studentId -> subjectId.
export async function loadLastTracks({ refData, yearId, studentIds }) {
  const thisYear = refData.years.find((y) => y.id === yearId);
  if (!thisYear || studentIds.length === 0) return { data: new Map(), error: null };
  const en = await fetchIn("enrollments", "student_id", studentIds, "id,student_id,academic_year_id");
  if (en.error) return en;
  const yearNo = new Map(refData.years.map((y) => [y.id, y.year_ec]));
  const older = en.data.filter((e) => (yearNo.get(e.academic_year_id) ?? Infinity) < thisYear.year_ec);
  const pl = await fetchIn("cte_placements", "enrollment_id", older.map((e) => e.id), "enrollment_id,subject_id,section_id");
  if (pl.error) return pl;
  const byEnr = new Map(pl.data.filter((p) => p.section_id).map((p) => [p.enrollment_id, p.subject_id]));
  const out = new Map();
  older.sort((a, b) => yearNo.get(a.academic_year_id) - yearNo.get(b.academic_year_id)).forEach((e) => {
    if (byEnr.has(e.id)) out.set(e.student_id, byEnr.get(e.id));
  });
  return { data: out, error: null };
}
