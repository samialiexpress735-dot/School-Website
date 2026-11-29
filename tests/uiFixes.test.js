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
