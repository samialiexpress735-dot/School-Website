// Registration by student type (blueprint 4.3.1). Pure rules, so they can be tested without a screen.
// The database enforces the same rules (018_registration_by_type.sql); this gives friendly messages first.
//
//  "returning"    studied in this school last year and is in the system: found by search, nothing typed again
//  "legacy"       studied here but is not in the system (an old student with no records): no previous school
//  "other_school" comes from another school: a new Grade 9 entrant, or a transfer into Grade 10 to 12

export const KINDS = ["returning", "legacy", "other_school"];

// What is stored in students.came_from (a returning student keeps what is already stored)
export const cameFrom = (kind) => (kind === "other_school" ? "other_school" : kind === "legacy" ? "this_school" : null);

// Enrollment statuses a new registration may use
export function statusOptions(kind, gradeNo) {
  if (kind === "legacy") return ["promoted", "repeater"];
  if (kind === "other_school") return gradeNo === 9 ? ["new", "transfer_in"] : ["transfer_in", "new"];
  return ["new", "promoted", "repeater", "transfer_in"];
}
export const defaultStatus = (kind, gradeNo) => statusOptions(kind, gradeNo)[0] ?? "promoted";

// Which boxes the previous-education step shows, and which are required. The average mark of the last grade completed is
// typed once for a student who has no marks in the system. In Grade 11 and 12 it is also the CTE entry score.
export function previousRules({ kind, gradeNo, status }) {
  const r = { school: false, schoolRequired: false, previousGrade: false, certificate: false, certificateRequired: false, average: false, averageRequired: false, grade8: false };
  if (kind === "other_school") {
    r.school = true; r.schoolRequired = true; r.previousGrade = true; r.average = true;
    if (gradeNo === 9) { r.grade8 = true; r.averageRequired = status === "new"; r.previousGrade = false; }
    else if (gradeNo >= 10) { r.certificate = true; r.certificateRequired = status === "transfer_in"; r.averageRequired = true; }
  } else if (kind === "legacy") {
    r.average = true; r.averageRequired = gradeNo >= 11;
  }
  return r;
}

const filled = (v) => String(v ?? "").trim() !== "";
const inRange = (v) => Number(v) >= 0 && Number(v) <= 100;

// Error keys for the previous-education step (same keys as studentForm: previousSchool, grade8, certificate)
export function validatePrevious({ kind, f, gradeNo, status }) {
  const rule = previousRules({ kind, gradeNo, status });
  const errs = [];
  if (rule.schoolRequired && !filled(f.previous_school)) errs.push("previousSchool");
  if (rule.average && filled(f.grade8_exam_result) && !inRange(f.grade8_exam_result)) errs.push("grade8");
  else if (rule.averageRequired && !filled(f.grade8_exam_result)) errs.push("grade8");
  if (rule.certificateRequired && (!filled(f.transfer_certificate_no) || !filled(f.previous_grade))) errs.push("certificate");
  return errs;
}

// Does a new registration of this kind and grade choose a CTE track? (A returning student is handled in the returning flow.)
export const needsCteChoice = ({ kind, gradeNo }) => kind !== "returning" && (gradeNo === 11 || gradeNo === 12);

// The values to store when a student is NOT returning: a student from this school has no previous school.
export function cleanPrevious(kind, f) {
  if (kind === "legacy") return { ...f, previous_school: "", previous_grade: "", transfer_certificate_no: "" };
  return f;
}

// ---- returning students ----
// decided: the director's saved year-end decision ("promote" | "repeat" | "graduate" | "withdraw") or null.
// suggested: what the system calculates ("promote" | "repeat" | "graduate" | null), shown as not final.
export function suggestEnrollment({ lastGradeNo, decided, suggested }) {
  const decision = decided || suggested || null;
  const out = { decision, final: Boolean(decided), gradeNo: null, status: null, graduated: false, withdrawn: false };
  if (!decision) return out;
  if (decision === "graduate") return { ...out, graduated: true };
  if (decision === "withdraw") return { ...out, withdrawn: true };
  if (decision === "promote") return { ...out, gradeNo: Math.min(lastGradeNo + 1, 12), status: "promoted" };
  return { ...out, gradeNo: lastGradeNo, status: "repeater" };
}

// A written reason is needed when the registrar enrolls differently from the suggestion.
export function needsReason(suggestion, chosen) {
  if (!suggestion.gradeNo) return false;
  return suggestion.gradeNo !== chosen.gradeNo || suggestion.status !== chosen.status;
}

// The ranking mark for a returning student: the system average when it is complete, otherwise a typed entry score is needed.
export function returningScore({ average, complete }) {
  if (average != null && complete) return { score: Number(average), fromSystem: true, needsEntry: false };
  return { score: null, fromSystem: false, needsEntry: true };
}
