import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const shell = readFileSync(new URL("../src/components/Shell.jsx", import.meta.url), "utf8");
const cte = readFileSync(new URL("../src/pages/students/CtePage.jsx", import.meta.url), "utf8");

test("a chosen CTE track keeps its dark background when the pointer is over it", () => {
  assert.ok(css.includes(".rank-btn:hover:not(:disabled):not(.on)"));
  assert.ok(!/\.rank-btn:hover:not\(:disabled\) \{/.test(css));
});

test("the CTE Save button sits in a wrapper, not on the table cell itself", () => {
  assert.ok(!cte.includes('<td className="row-actions">'));
  assert.ok(/\.row-actions \.btn-small \{[^}]*white-space: nowrap/.test(css));
});

test("the sidebar is an overlay at every width and never takes a grid column", () => {
  assert.ok(/\.frame \{[^}]*grid-template-columns: minmax\(0, 1fr\)/.test(css));
  assert.ok(!css.includes("grid-template-columns: 15.5rem"));
  assert.ok(/\.sidebar \{ position: fixed;/.test(css));
  assert.ok(/\.scrim \{ display: block; position: fixed;/.test(css));
});

test("the faded area, Escape, a page change and the close button all collapse the sidebar", () => {
  assert.ok(shell.includes('className={`scrim'));
  assert.ok(shell.includes("onClick={() => setOpen(false)}"));
  assert.ok(shell.includes('e.key === "Escape"'));
  assert.ok(shell.includes("useEffect(() => setOpen(false), [pathname])"));
  assert.ok(shell.includes("sidebar-close"));
});

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

test("roster and marks results use subject codes as column headings", () => {
  assert.ok(read("../src/pages/reports/RosterPage.jsx").includes("{s.code}"));
  assert.ok(read("../src/pages/marks/ResultsPage.jsx").includes("{s.code}"));
});

test("allocation: a student in a section has a one-click remove button, the unplaced column does not", () => {
  const src = read("../src/pages/students/AllocationPage.jsx");
  assert.ok(src.includes("c.key !== null && ("));
  assert.ok(src.includes("move(s.id, null)"));
});

test("student and staff lists keep their filters inside the filter menu", () => {
  for (const f of ["students/StudentListPage", "staff/StaffListPage"]) {
    const src = read(`../src/pages/${f}.jsx`);
    assert.ok(src.includes("<FilterMenu"), f);
    assert.ok(!/<div className="toolbar">\s*<input[^>]*\/>\s*<select/.test(src), f);
  }
});

test("both languages have the filter texts", async () => {
  const en = (await import("../src/i18n/en.js")).default;
  const am = (await import("../src/i18n/am.js")).default;
  for (const k of ["filters", "filtersActive", "clearFilters", "done"]) { assert.ok(en.common[k], k); assert.ok(am.common[k], k); }
  assert.ok(en.allocation.removeLabel && am.allocation.removeLabel);
});

test("the form designer has a full-screen mode that fits the form and can be left with Esc", () => {
  const src = read("../src/pages/reports/TemplateDesignerPage.jsx");
  assert.ok(src.includes("is-focus") && src.includes("fitZoom") && src.includes("setFocus(false)"));
  assert.ok(/\.studio\.is-focus \{ position: fixed; inset: 0;/.test(css));
  assert.ok(/\.tool-btn \{ white-space: nowrap;/.test(css));
});

test("full screen hides the school top bar and does not rely on the page's fade-in transform", () => {
  assert.ok(/html\.designer-focus \.topbar[^{]*\{ display: none !important/.test(css));
  assert.ok(/html\.designer-focus \.page-enter[^{]*\{ animation: none !important/.test(css));
});
