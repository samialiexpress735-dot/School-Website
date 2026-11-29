import test from "node:test";
import assert from "node:assert/strict";
import en from "../src/i18n/en.js";
import am from "../src/i18n/am.js";

// Registration must not say "Grade 8" for every student: a transfer student's previous result is for another grade.
test("the previous result field is not tied to Grade 8, and it explains itself in both languages", () => {
  for (const L of [en, am]) {
    const w = L.students.wizard;
    assert.ok(w.grade8Hint && w.grade8Hint.length > 20);
    assert.ok(!/8/.test(w.grade8), "the field label must not name one grade");
  }
  assert.ok(en.cte.entryFromPrevious && am.cte.entryFromPrevious);
  assert.ok(en.cte.loadFailed && am.cte.loadFailed);
});
