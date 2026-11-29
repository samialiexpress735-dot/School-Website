import { useEffect, useRef, useState } from "react";
import { useLang } from "../i18n/index.jsx";

// A funnel button that opens a small panel with the filters, so a list page does not show every filter at once.
// "count" is the number of filters in use (shown on the button); "onClear" puts them back to "all".
// Children are the filter fields: <div className="filter-field"><label>..</label><select>..</select></div>.
export default function FilterMenu({ count = 0, onClear, children }) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const button = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    const onDown = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("mousedown", onDown); };
  }, [open]);

  return (
    <div className="filter-menu" ref={box}>
      <button type="button" ref={button} className={`filter-btn${count ? " has-filters" : ""}`} aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen((v) => !v)}>
        <svg className="nav-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 5h16l-6.2 7.4V19l-3.6-1.8v-4.8z" /></svg>
        <span>{t("common.filters")}</span>
        {count > 0 && <span className="filter-count" aria-label={t("common.filtersActive", { n: count })}>{count}</span>}
      </button>
      {open && (
        <div className="filter-panel" role="dialog" aria-label={t("common.filters")}>
          <div className="filter-grid">{children}</div>
          <div className="filter-actions">
            <button type="button" className="btn-small secondary" disabled={!count} onClick={onClear}>{t("common.clearFilters")}</button>
            <button type="button" className="btn-small" onClick={() => setOpen(false)}>{t("common.done")}</button>
          </div>
        </div>
      )}
    </div>
  );
}
