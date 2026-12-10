// The first question of registration (blueprint 4.3.1): where does this student come from?
import { useState } from "react";
import { useLang } from "../../i18n/index.jsx";
import { pick } from "../../lib/ui.jsx";
import { KINDS } from "../../lib/studentKind.js";

export default function StudentTypePicker({ grades, onPick }) {
  const { t, lang } = useLang();
  const [kind, setKind] = useState(null);
  const [gradeId, setGradeId] = useState("");
  const [err, setErr] = useState(false);
  const needsGrade = kind && kind !== "returning";

  function go() {
    if (!kind) return;
    if (needsGrade && !gradeId) return setErr(true);
    onPick(kind, gradeId);
  }
  return (
    <section className="panel step-enter">
      <h2>{t("students.wizard.type.title")}</h2>
      <p className="muted">{t("students.wizard.type.help")}</p>
      <div className="type-cards" role="radiogroup" aria-label={t("students.wizard.type.title")}>
        {KINDS.map((k) => (
          <label key={k} className={`type-card${kind === k ? " on" : ""}`}>
            <input type="radio" name="student_kind" value={k} checked={kind === k} onChange={() => { setKind(k); setErr(false); }} />
            <strong>{t(`students.wizard.type.${k}`)}</strong>
            <span className="muted small">{t(`students.wizard.type.${k}Help`)}</span>
          </label>
        ))}
      </div>
      {needsGrade && (
        <div className="formgrid">
          <div>
            <label htmlFor="kind_grade">{t("students.wizard.type.gradeJoining")} *</label>
            <select id="kind_grade" value={gradeId} aria-invalid={err ? "true" : undefined} onChange={(e) => { setGradeId(e.target.value); setErr(false); }}>
              <option value="">—</option>
              {grades.map((g) => <option key={g.id} value={g.id}>{pick(g, lang)}</option>)}
            </select>
            {err && <p className="field-error" role="alert">{t("students.wizard.type.chooseGrade")}</p>}
          </div>
        </div>
      )}
      <div className="row-actions wizard-actions">
        <button type="button" className="btn-small" onClick={go} disabled={!kind}>{t("students.wizard.type.continue")}</button>
      </div>
    </section>
  );
}
