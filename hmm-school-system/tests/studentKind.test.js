import test from "node:test";
import assert from "node:assert/strict";
import { cameFrom, statusOptions, defaultStatus, previousRules, validatePrevious, needsCteChoice, cleanPrevious, suggestEnrollment, needsReason, returningScore } from "../src/lib/studentKind.js";
import { validateStep, buildPayload, EMPTY_STUDENT } from "../src/lib/studentForm.js";
import en from "../src/i18n/en.js";

const f = (o = {}) => ({ ...EMPTY_STUDENT, ...o });

test("a student from this school has no previous school; one from another school must have it", () => {
  assert.equal(previousRules({ kind: "legacy", gradeNo: 10, status: "promoted" }).school, false);
  assert.equal(previousRules({ kind: "other_school", gradeNo: 9, status: "new" }).schoolRequired, true);
  assert.deepEqual(validatePrevious({ kind: "other_school", f: f({ grade8_exam_result: "70" }), gradeNo: 9, status: "new" }), ["previousSchool"]);
  assert.deepEqual(validatePrevious({ kind: "legacy", f: f(), gradeNo: 10, status: "promoted" }), []);
});

test("the average is required where the system has no marks to read", () => {
  assert.deepEqual(validatePrevious({ kind: "other_school", f: f({ previous_school: "X" }), gradeNo: 10, status: "transfer_in" }).sort(), ["certificate", "grade8"]);
  assert.deepEqual(validatePrevious({ kind: "legacy", f: f(), gradeNo: 11, status: "promoted" }), ["grade8"]);
  assert.deepEqual(validatePrevious({ kind: "legacy", f: f(), gradeNo: 10, status: "promoted" }), []);
  assert.deepEqual(validatePrevious({ kind: "legacy", f: f({ grade8_exam_result: "101" }), gradeNo: 11, status: "promoted" }), ["grade8"]);
});

test("a Grade 9 entrant: Grade 8 result, no certificate asked", () => {
  const r = previousRules({ kind: "other_school", gradeNo: 9, status: "new" });
  assert.equal(r.grade8, true); assert.equal(r.certificate, false); assert.equal(r.averageRequired, true);
});

test("statuses and defaults follow the type", () => {
  assert.deepEqual(statusOptions("legacy", 10), ["promoted", "repeater"]);
  assert.equal(defaultStatus("other_school", 9), "new");
  assert.equal(defaultStatus("other_school", 11), "transfer_in");
  assert.equal(cameFrom("legacy"), "this_school"); assert.equal(cameFrom("other_school"), "other_school"); assert.equal(cameFrom("returning"), null);
});

test("CTE choice is asked in Grades 11 and 12 for a new registration, never in the returning flow", () => {
  assert.equal(needsCteChoice({ kind: "other_school", gradeNo: 12 }), true);
  assert.equal(needsCteChoice({ kind: "legacy", gradeNo: 11 }), true);
  assert.equal(needsCteChoice({ kind: "legacy", gradeNo: 10 }), false);
  assert.equal(needsCteChoice({ kind: "returning", gradeNo: 11 }), false);
});

test("validateStep and buildPayload use the type; a student from this school stores no previous school", () => {
  const ctx = { f: f({ previous_school: "Old", grade8_exam_result: "80" }), guardians: [], enroll: { on: true, gradeNo: 10, status: "promoted" }, kind: "legacy" };
  assert.deepEqual(validateStep(3, ctx), []);
  const p = buildPayload(ctx.f, [], null, "legacy");
  assert.equal(p.student.previous_school, ""); assert.equal(p.student.came_from, "this_school");
  assert.equal(buildPayload(f({ previous_school: "A" }), [], null, "other_school").student.previous_school, "A");
  assert.equal(cleanPrevious("other_school", f({ previous_school: "A" })).previous_school, "A");
});

test("returning student: the suggestion follows the saved decision, else the calculation (not final)", () => {
  assert.deepEqual(suggestEnrollment({ lastGradeNo: 9, decided: "promote", suggested: "repeat" }), { decision: "promote", final: true, gradeNo: 10, status: "promoted", graduated: false, withdrawn: false });
  const calc = suggestEnrollment({ lastGradeNo: 10, decided: null, suggested: "repeat" });
  assert.equal(calc.final, false); assert.equal(calc.gradeNo, 10); assert.equal(calc.status, "repeater");
  assert.equal(suggestEnrollment({ lastGradeNo: 12, decided: "graduate" }).graduated, true);
  assert.equal(suggestEnrollment({ lastGradeNo: 11, decided: null, suggested: null }).gradeNo, null);
});

test("a different enrollment from the suggestion needs a written reason", () => {
  const sg = suggestEnrollment({ lastGradeNo: 9, decided: "promote" });
  assert.equal(needsReason(sg, { gradeNo: 10, status: "promoted" }), false);
  assert.equal(needsReason(sg, { gradeNo: 9, status: "repeater" }), true);
});

test("the ranking mark is the system average only when it is complete", () => {
  assert.deepEqual(returningScore({ average: 72.5, complete: true }), { score: 72.5, fromSystem: true, needsEntry: false });
  assert.equal(returningScore({ average: 72.5, complete: false }).needsEntry, true);
  assert.equal(returningScore({ average: null, complete: false }).needsEntry, true);
});

test("the texts used by the new screens exist", () => {
  for (const k of ["title", "help", "returning", "legacy", "other_school", "gradeJoining"]) assert.ok(en.students.wizard.type[k], k);
  for (const k of ["title", "searchLabel", "resultTitle", "reasonRequired", "cteKept", "cteEntry", "save"]) assert.ok(en.returning[k], k);
});
