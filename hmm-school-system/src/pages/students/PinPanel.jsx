import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase.js";
import { useLang } from "../../i18n/index.jsx";
import { useNotice, Notice } from "../../lib/ui.jsx";
import { formatPin, MASKED_PIN, printSlip } from "../../lib/pin.js";

// The student's PIN: hidden until shown, can be copied or printed on a small card for the parent, and can be reissued
// (a reason is required and recorded). The database decides who may see it (can_see_pin); a person who may not simply sees nothing.
export default function PinPanel({ studentId, studentCode, studentName, canReissue = false, startRevealed = false, compact = false }) {
  const { t, lang } = useLang();
  const notice = useNotice();
  const [pin, setPin] = useState(null);       // null while loading, "" when not allowed
  const [revealed, setRevealed] = useState(startRevealed);
  const [askReason, setAskReason] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    setPin(null);
    supabase.rpc("student_pin", { p_student: studentId }).then(({ data, error }) => { if (alive) setPin(error || !data ? "" : data); });
    return () => { alive = false; };
  }, [studentId]);

  if (pin === null || pin === "") return null;

  async function copy() {
    try { await navigator.clipboard.writeText(pin); notice.setNotice({ type: "ok", text: t("pin.copied") }); } catch { /* the PIN is on screen: it can be read out or typed */ }
  }
  function print() {
    printSlip({
      school: t("school.name"), title: t("pin.slip.title"), name: studentName, idLabel: t("pin.slip.studentId"), code: studentCode,
      pinLabel: t("pin.slip.pin"), pin, note: t("pin.slip.note"), lang,
    });
  }
  async function reissue() {
    notice.clear();
    if (reason.trim().length < 5) return notice.fail(null, t("pin.reasonShort"));
    setBusy(true);
    const { data, error } = await supabase.rpc("reissue_student_pin", { p_student: studentId, p_reason: reason.trim() });
    setBusy(false);
    if (error) return notice.fail(error);
    setPin(data); setRevealed(true); setAskReason(false); setReason("");
    notice.setNotice({ type: "ok", text: t("pin.reissued") });
  }

  return (
    <section className={`panel pin-box${compact ? " compact" : ""}`} aria-label={t("pin.title")}>
      <h2>{t("pin.title")}</h2>
      {!compact && <p className="muted">{t("pin.help")}</p>}
      <Notice notice={notice.notice} />
      <p className="pin-value" aria-live="polite">{revealed ? formatPin(pin) : MASKED_PIN}</p>
      <div className="row-actions">
        <button type="button" className="btn-small secondary" aria-pressed={revealed} onClick={() => setRevealed((v) => !v)}>{revealed ? t("pin.hide") : t("pin.show")}</button>
        <button type="button" className="btn-small secondary" onClick={copy}>{t("pin.copy")}</button>
        <button type="button" className="btn-small" onClick={print}>{t("pin.printSlip")}</button>
        {canReissue && !askReason && <button type="button" className="btn-small danger" onClick={() => setAskReason(true)}>{t("pin.reissue")}</button>}
      </div>
      {canReissue && askReason && (
        <div className="subpanel">
          <p className="muted small">{t("pin.reissueHelp")}</p>
          <label htmlFor={`pin_reason_${studentId}`}>{t("pin.reason")}</label>
          <input id={`pin_reason_${studentId}`} value={reason} placeholder={t("pin.reasonPlaceholder")} onChange={(e) => setReason(e.target.value)} />
          <div className="row-actions wizard-actions">
            <button type="button" className="btn-small danger" disabled={busy} aria-busy={busy} onClick={reissue}>{t("pin.reissueNow")}</button>
            <button type="button" className="btn-small secondary" onClick={() => { setAskReason(false); setReason(""); notice.clear(); }}>{t("dialog.cancel")}</button>
          </div>
        </div>
      )}
    </section>
  );
}
