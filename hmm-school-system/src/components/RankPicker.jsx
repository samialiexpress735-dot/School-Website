// Click-to-rank: the tracks are shown in a row; the first one clicked becomes choice 1, the next choice 2, and so on.
// Clicking a chosen track again removes it (the ones after it move up). "value" is always an array of 4 ids, "" for not chosen yet.
import { useLang } from "../i18n/index.jsx";
import { pick } from "../lib/ui.jsx";

export const toFour = (a) => Array.from({ length: 4 }, (_, i) => a?.[i] || "");

export default function RankPicker({ tracks, value, onChange, disabled, invalid }) {
  const { t, lang } = useLang();
  const chosen = (value || []).filter(Boolean);
  const place = (id) => chosen.indexOf(id);

  function click(id) {
    if (disabled) return;
    const at = place(id);
    const next = at >= 0 ? chosen.filter((x) => x !== id) : [...chosen, id];
    onChange(toFour(next));
  }

  return (
    <div className="rank-picker" role="group" aria-invalid={invalid ? "true" : undefined}>
      <div className="rank-row">
        {tracks.map((tr) => {
          const at = place(tr.id);
          return (
            <button key={tr.id} type="button" className={`rank-btn${at >= 0 ? " on" : ""}`} aria-pressed={at >= 0} disabled={disabled} onClick={() => click(tr.id)}
              aria-label={at >= 0 ? `${t("cte.choiceN", { n: at + 1 })}: ${pick(tr, lang)}` : pick(tr, lang)}>
              <span className="rank-no" aria-hidden="true">{at >= 0 ? at + 1 : ""}</span>
              <span className="rank-name">{pick(tr, lang)}</span>
            </button>
          );
        })}
      </div>
      {!disabled && chosen.length > 0 && <button type="button" className="btn-small secondary" onClick={() => onChange(toFour([]))}>{t("cte.startAgain")}</button>}
    </div>
  );
}
