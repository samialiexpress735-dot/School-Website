// Run with:  npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { formatPin, normalizePin, isPinShape, chunk, slipHtml, PIN_VIEWER_ROLES, PIN_MANAGER_ROLES, MASKED_PIN } from "../src/lib/pin.js";
import { FIELD_KEYS, fieldText, buildPrintItems } from "../src/lib/reportTemplate.js";
import en from "../src/i18n/en.js";
import am from "../src/i18n/am.js";

const get = (o, path) => path.split(".").reduce((x, k) => (x == null ? x : x[k]), o);

test("a PIN is shown as 3 + 3 digits and typed input is cleaned", () => {
  assert.equal(formatPin("123456"), "123 456");
  assert.equal(formatPin("12345"), "12345");   // anything that is not 6 digits is left as it is
  assert.equal(formatPin(null), "");
  assert.equal(normalizePin(" 123-456 "), "123456");
  assert.equal(normalizePin("12 34 56"), "123456");
  assert.ok(isPinShape("123 456") && isPinShape("007007"));
  assert.ok(!isPinShape("12345") && !isPinShape("1234567") && !isPinShape("12ab56") && !isPinShape(""));
});

test("chunking keeps every id and respects the size", () => {
  const ids = Array.from({ length: 450 }, (_, i) => i);
  const parts = chunk(ids, 200);
  assert.deepEqual(parts.map((p) => p.length), [200, 200, 50]);
  assert.deepEqual(parts.flat(), ids);
  assert.deepEqual(chunk([], 200), []);
});

test("the slip carries the student, ID and PIN and cannot inject HTML", () => {
  const html = slipHtml({ school: "Haile Mariam Mamo", title: "Results access card", name: "<img src=x onerror=alert(1)> Meron", idLabel: "Student ID", code: "HMM-2019-7QK4M-X", pinLabel: "PIN", pin: "123456", note: "Keep it private & safe", lang: "en" });
  assert.ok(html.includes("HMM-2019-7QK4M-X") && html.includes("123 456") && html.includes("Keep it private &amp; safe"));
  assert.ok(!html.includes("<img"));
  assert.ok(html.includes("&lt;img"));
});

test("who may be shown the panel and who may reissue", () => {
  assert.ok(PIN_VIEWER_ROLES.includes("registrar") && PIN_VIEWER_ROLES.includes("teacher"));   // a teacher only passes the database check as homeroom teacher
  assert.ok(!PIN_VIEWER_ROLES.includes("unit_leader"));
  assert.deepEqual([...PIN_MANAGER_ROLES].sort(), ["director", "registrar", "system_admin", "vice_director"]);
  assert.ok(!PIN_MANAGER_ROLES.includes("teacher"));
  assert.ok(MASKED_PIN.length > 0 && !/\d/.test(MASKED_PIN));
});

test("the report card designer offers a PIN field and prints it", () => {
  assert.ok(FIELD_KEYS.includes("pin"));
  assert.equal(fieldText("pin", null, { pin: "123456" }), "123456");
  assert.equal(fieldText("pin", null, {}), "");       // a student whose PIN the person may not see: blank box
  const layout = { pages: [{ path: "p", w: 1, h: 1 }], rows: [], columns: [], fields: [{ id: "f1", page: 0, key: "pin", x: 10, y: 10, w: 20 }] };
  assert.equal(buildPrintItems(layout, null, { pin: "654321" }).map((i) => i.text).join(), "654321");
  assert.equal(buildPrintItems(layout, null, { pin: "" }).length, 0);
});

test("every PIN text exists in English and Amharic", () => {
  const keys = ["title", "help", "registeredNote", "show", "hide", "copy", "copied", "printSlip", "reissue", "reissueHelp", "reason", "reasonPlaceholder", "reissueNow", "reissued", "reasonShort", "slip.title", "slip.studentId", "slip.pin", "slip.note"].map((k) => `pin.${k}`);
  keys.push("reports.designer.fieldKeys.pin");
  for (const k of keys) {
    assert.ok(typeof get(en, k) === "string" && get(en, k).length, `EN missing ${k}`);
    assert.ok(typeof get(am, k) === "string" && get(am, k).length, `AM missing ${k}`);
  }
});
