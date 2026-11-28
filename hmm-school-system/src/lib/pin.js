// Student PIN (blueprint 4.11). The PIN itself is worked out by the database (migration 016); this file only formats,
// prints and sends it. Nothing here can create or guess a PIN.

// Who may be shown the PIN panel on a student profile. The database decides for real (can_see_pin): the system admin, registrar,
// director, vice director, and the homeroom teacher of the student's section. Unit leaders and other teachers never see it.
export const PIN_VIEWER_ROLES = ["system_admin", "registrar", "director", "vice_director", "teacher"];
// Who may reissue a PIN (a reason is required and recorded).
export const PIN_MANAGER_ROLES = ["system_admin", "registrar", "director", "vice_director"];

export const MASKED_PIN = "••• •••";

// "123456" -> "123 456" (easier to read aloud and to copy)
export const formatPin = (pin) => (/^\d{6}$/.test(String(pin ?? "")) ? `${pin.slice(0, 3)} ${pin.slice(3)}` : String(pin ?? ""));

// What a person types: spaces and dashes are ignored
export const normalizePin = (text) => String(text ?? "").replace(/\D/g, "");
export const isPinShape = (text) => /^\d{6}$/.test(normalizePin(text));

export function chunk(list, size) {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// A small card for the parent: school, student, ID and PIN. Plain HTML so it prints the same everywhere.
export function slipHtml({ school, title, name, idLabel, code, pinLabel, pin, note, lang = "en" }) {
  return `<!doctype html><html lang="${esc(lang)}"><head><meta charset="utf-8"><title>${esc(title)}</title><style>
  @page { size: A6 landscape; margin: 8mm; }
  body { font-family: "Noto Sans Ethiopic", "Nyala", "Segoe UI", Arial, sans-serif; color: #12304f; margin: 0; }
  .slip { border: 2px solid #12304f; border-radius: 6px; padding: 10px 14px; }
  h1 { font-size: 13pt; margin: 0 0 2px; } h2 { font-size: 10pt; font-weight: 400; margin: 0 0 8px; color: #55657a; }
  .name { font-size: 12pt; font-weight: 700; margin: 6px 0; }
  .row { display: flex; justify-content: space-between; gap: 12px; margin: 6px 0; align-items: baseline; }
  .label { font-size: 9pt; color: #55657a; } .val { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 15pt; font-weight: 700; letter-spacing: .06em; }
  .pin { font-size: 22pt; } .note { font-size: 8.5pt; color: #55657a; margin-top: 8px; border-top: 1px solid #c9d3df; padding-top: 6px; }
  </style></head><body><div class="slip">
  <h1>${esc(school)}</h1><h2>${esc(title)}</h2>
  <div class="name">${esc(name)}</div>
  <div class="row"><span class="label">${esc(idLabel)}</span><span class="val">${esc(code)}</span></div>
  <div class="row"><span class="label">${esc(pinLabel)}</span><span class="val pin">${esc(formatPin(pin))}</span></div>
  <div class="note">${esc(note)}</div></div></body></html>`;
}

// Prints the slip from a hidden frame, so the rest of the app is not touched.
export function printSlip(opts) {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
  document.body.appendChild(frame);
  const doc = frame.contentWindow.document;
  doc.open();
  doc.write(slipHtml(opts));
  doc.close();
  const go = () => {
    frame.contentWindow.focus();
    frame.contentWindow.print();
    setTimeout(() => frame.remove(), 2000);
  };
  if (doc.readyState === "complete") setTimeout(go, 50); else frame.onload = go;
}
