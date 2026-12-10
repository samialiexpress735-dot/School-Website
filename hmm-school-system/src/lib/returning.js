// Finding a student who is already in the system (blueprint 4.3.1) and reading last year's result from the system.
import { supabase } from "./supabase.js";
import { loadReport } from "./reportsData.js";
import { loadMarksReference, fetchAll } from "./marksData.js";
import { loadLastTracks } from "./cteData.js";
import { suggestDecision } from "./reports.js";
import { suggestEnrollment } from "./studentKind.js";
import { looksLikeStudentCode, normalizeStudentCode } from "./studentCode.js";

// characters that would break a PostgREST filter
const safe = (s) => s.replace(/[,()%*\\]/g, " ").trim();

const STUDENT_COLUMNS = "id,student_code,first_name,father_name,grandfather_name,first_name_am,father_name_am,grandfather_name_am,sex,date_of_birth,status,came_from";

// Search by name (English or Amharic), student ID, or a guardian's phone number. Returns up to 20 students, each with their enrollments.
export async function searchStudents(text) {
  const q = safe(String(text ?? ""));
  if (q.length < 2) return { data: [], error: null };
  const ids = new Set();

  const isPhone = /^[+\d][\d\s-]{5,}$/.test(q);
  if (isPhone) {
    const phone = q.replace(/[\s-]/g, "");
    const g = await supabase.from("guardians").select("id").or(`phone.eq.${phone},phone.eq.${q}`).limit(20);
    if (g.error) return g;
    if (g.data.length) {
      const sg = await supabase.from("student_guardians").select("student_id").in("guardian_id", g.data.map((x) => x.id)).limit(40);
      if (sg.error) return sg;
      sg.data.forEach((x) => ids.add(x.student_id));
    }
  }

  let query = supabase.from("students").select(STUDENT_COLUMNS).limit(20);
  if (looksLikeStudentCode(q)) {
    query = query.eq("student_code", normalizeStudentCode(q));
  } else {
    for (const token of q.split(/\s+/).filter(Boolean)) {
      query = query.or(["first_name", "father_name", "grandfather_name", "first_name_am", "father_name_am", "grandfather_name_am", "student_code"].map((c) => `${c}.ilike.%${token}%`).join(","));
    }
  }
  const byName = await query.order("first_name");
  if (byName.error) return byName;
  const rows = new Map(byName.data.map((s) => [s.id, s]));
  const missing = [...ids].filter((id) => !rows.has(id));
  if (missing.length) {
    const more = await supabase.from("students").select(STUDENT_COLUMNS).in("id", missing);
    if (more.error) return more;
    more.data.forEach((s) => rows.set(s.id, s));
  }
  const list = [...rows.values()].slice(0, 20);
  if (!list.length) return { data: [], error: null };

  const en = await supabase.from("enrollments")
    .select("id,student_id,academic_year_id,grade_id,stream_id,section_id,status,academic_years(label,year_ec),sections(name,shift)")
    .in("student_id", list.map((s) => s.id));
  if (en.error) return en;
  return { data: list.map((s) => ({ ...s, enrollments: en.data.filter((e) => e.student_id === s.id).sort((a, b) => (b.academic_years?.year_ec || 0) - (a.academic_years?.year_ec || 0)) })), error: null };
}

// Everything the returning-student screen shows for one student and the year being enrolled:
//   previous  the latest enrollment before that year (grade, section, stream)
//   already   an enrollment the student already has in that year (then nothing is enrolled twice)
//   result    last year's yearly average read from the system, whether the marks were complete, the saved decision,
//             and what the system would suggest
//   lastTrack the CTE track of last year (Grade 12 keeps it)
export async function loadReturning({ userId, studentId, yearId, refData: given }) {
  const refData = given || (await loadMarksReference(userId));
  if (refData.error) return { data: null, error: refData.error };
  const year = refData.years.find((y) => y.id === yearId);
  if (!year) return { data: null, error: new Error("year") };

  const en = await supabase.from("enrollments")
    .select("id,academic_year_id,grade_id,stream_id,section_id,status,academic_years(label,year_ec),sections(name,shift)")
    .eq("student_id", studentId);
  if (en.error) return { data: null, error: en.error };
  const already = en.data.find((e) => e.academic_year_id === yearId) || null;
  const older = en.data.filter((e) => (e.academic_years?.year_ec ?? Infinity) < year.year_ec).sort((a, b) => b.academic_years.year_ec - a.academic_years.year_ec);
  const previous = older[0] || null;
  const out = { refData, year, previous, already, history: en.data, result: null, lastTrack: null };
  if (!previous) return { data: out, error: null };

  const prevGrade = refData.grades.find((g) => g.id === previous.grade_id);
  const gs = await fetchAll(() => supabase.from("grade_subjects").select("*").eq("academic_year_id", previous.academic_year_id));
  if (gs.error) return { data: null, error: gs.error };
  const rep = await loadReport({ refData, gradeSubjects: gs.data, yearId: previous.academic_year_id, gradeId: previous.grade_id, sectionId: previous.section_id || undefined, withDecisions: true });
  if (rep.error) return { data: null, error: rep.error };
  let row = null;
  for (const g of rep.data.groups) for (const r of g.report.rows) if (r.enrollment.id === previous.id) row = r;
  const decided = rep.data.decisions.get(previous.id) || null;
  const suggested = row ? suggestDecision({ overall: row.overall, complete: row.complete, gradeNumber: prevGrade?.number, passMark: refData.passMark }) : null;
  out.result = {
    average: row ? row.overall : null,
    complete: Boolean(row?.complete),
    passMark: refData.passMark,
    decided, suggested,
    suggestion: suggestEnrollment({ lastGradeNo: prevGrade?.number, decided, suggested }),
    lastGradeNo: prevGrade?.number ?? null,
  };
  const tr = await loadLastTracks({ refData, yearId, studentIds: [studentId] });
  if (!tr.error) out.lastTrack = tr.data.get(studentId) || null;
  return { data: out, error: null };
}
