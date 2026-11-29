import { useState } from "react";
import { supabase } from "../../lib/supabase.js";
import { useAuth } from "../../lib/AuthContext.jsx";
import { useLang } from "../../i18n/index.jsx";
import { useQuery, useNotice, Notice, LoadError, Loading, useRowFlash } from "../../lib/ui.jsx";
import { can, STRUCTURE_EDITORS } from "../../lib/roles.js";
import EcDateInput from "../../components/EcDateInput.jsx";
import { useConfirm } from "../../components/Dialogs.jsx";
import { gcToEc } from "../../lib/ethiopian.js";

function SemesterRow({ sem, editable, onDone, notice }) {
  const { t } = useLang();
  const [start, setStart] = useState(sem.start_date || "");
  const [end, setEnd] = useState(sem.end_date || "");
  const [bad, setBad] = useState({});

  async function save() {
    if (bad.start || bad.end) return notice.fail(null, t("date.fixDates"));
    if (start && end && end < start) return notice.fail(null, t("years.invalidDates"));
    const { error } = await supabase.from("semesters").update({ start_date: start || null, end_date: end || null }).eq("id", sem.id);
    error ? notice.fail(error) : (notice.ok(), onDone());
  }
  async function toggleLock() {
    const { error } = await supabase.from("semesters").update({ is_locked: !sem.is_locked }).eq("id", sem.id);
    error ? notice.fail(error) : (notice.ok(), onDone());
  }

  return (
    <tr>
      <th scope="row" className="stack-title">
        {t("years.semester", { n: sem.number })} {sem.is_locked && <span className="pill">{t("common.locked")}</span>}
      </th>
      <td data-label={t("common.start")}>
        <EcDateInput id={`sem-${sem.id}-s`} label={t("common.start")} value={start} onChange={(iso, st) => { setStart(iso); setBad((b) => ({ ...b, start: ["incomplete", "invalid", "range"].includes(st) })); }} disabled={!editable} compact />
      </td>
      <td data-label={t("common.end")}>
        <EcDateInput id={`sem-${sem.id}-e`} label={t("common.end")} value={end} onChange={(iso, st) => { setEnd(iso); setBad((b) => ({ ...b, end: ["incomplete", "invalid", "range"].includes(st) })); }} disabled={!editable} compact />
      </td>
      <td className="row-actions" data-label="">
        {editable && (
          <>
            <button type="button" className="btn-small" onClick={save}>{t("common.save")}</button>
            <button type="button" className="btn-small secondary" onClick={toggleLock}>
              {sem.is_locked ? t("years.unlock") : t("years.lock")}
            </button>
          </>
        )}
      </td>
    </tr>
  );
}

export default function YearsPage() {
  const confirm = useConfirm();
  const { t } = useLang();
  const { profile } = useAuth();
  const editable = can(profile, STRUCTURE_EDITORS);
  const notice = useNotice();
  const [yearEc, setYearEc] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [badAdd, setBadAdd] = useState({});

  const { data, error, loading, reload } = useQuery(async () => {
    const [y, s] = await Promise.all([
      supabase.from("academic_years").select("*").order("year_ec", { ascending: false }),
      supabase.from("semesters").select("*").order("number"),
    ]);
    if (y.error) return y;
    if (s.error) return s;
    return { data: { years: y.data, semesters: s.data } };
  }, []);
  const flash = useRowFlash(data?.years);

  // The school year starts on Meskerem 1 of its own year, so a start date in another Ethiopian year is probably a slip
  const startEc = startDate ? gcToEc(startDate) : null;
  const startYearMismatch = !!startEc && Number.isInteger(Number(yearEc)) && Number(yearEc) > 0 && startEc.year !== Number(yearEc);

  async function addYear(e) {
    e.preventDefault();
    notice.clear();
    const n = Number(yearEc);
    if (!Number.isInteger(n) || n < 1990 || n > 2100) return notice.fail(null, t("years.invalidYear"));
    if (badAdd.start || badAdd.end) return notice.fail(null, t("date.fixDates"));
    if (startDate && endDate && endDate < startDate) return notice.fail(null, t("years.invalidDates"));
    const { data: created, error: err } = await supabase
      .from("academic_years")
      .insert({ year_ec: n, label: `${n} E.C.`, gc_start_year: n + 7, start_date: startDate || null, end_date: endDate || null })
      .select("id")
      .single();
    if (err) return notice.fail(err);
    const { error: err2 } = await supabase.from("semesters").insert([
      { academic_year_id: created.id, number: 1 },
      { academic_year_id: created.id, number: 2 },
    ]);
    if (err2) return notice.fail(err2);
    setYearEc(""); setStartDate(""); setEndDate("");
    notice.ok();
    reload();
  }

  async function run(promise) {
    const { error: err } = await promise;
    err ? notice.fail(err) : (notice.ok(), reload());
  }
  const setCurrent = (id) => run(supabase.rpc("set_current_year", { p_year: id }));
  const toggleClosed = async (y) => {
    if (!y.is_closed && !(await confirm({ title: t("dialog.closeYear.title"), body: t("dialog.closeYear.body"), confirmLabel: t("dialog.closeYear.confirm"), tone: "danger" }))) return;
    run(supabase.from("academic_years").update({ is_closed: !y.is_closed }).eq("id", y.id));
  };

  if (loading) return <Loading />;
  if (error) return <LoadError />;

  return (
    <>
      {!editable && <p className="muted">{t("common.readOnly")}</p>}
      <Notice notice={notice.notice} />

      {editable && (
        <form className="panel formgrid" onSubmit={addYear}>
          <h2>{t("years.add")}</h2>
          <div>
            <label htmlFor="yearEc">{t("years.yearEc")}</label>
            <input id="yearEc" type="number" inputMode="numeric" value={yearEc} onChange={(e) => setYearEc(e.target.value)} placeholder={t("years.yearEcHelp")} required />
          </div>
          <div>
            <EcDateInput id="ystart" label={t("common.start")} value={startDate} onChange={(iso, st) => { setStartDate(iso); setBadAdd((b) => ({ ...b, start: ["incomplete", "invalid", "range"].includes(st) })); }} />
          </div>
          <div>
            <EcDateInput id="yend" label={t("common.end")} value={endDate} onChange={(iso, st) => { setEndDate(iso); setBadAdd((b) => ({ ...b, end: ["incomplete", "invalid", "range"].includes(st) })); }} />
          </div>
          {startYearMismatch && <p className="flash warn full" role="status">{t("years.startMismatch", { start: startEc.year, year: Number(yearEc) })}</p>}
          <div className="formgrid-action full"><button type="submit" className="btn-small">{t("common.add")}</button></div>
          <p className="muted small full">{t("years.dateNote")}</p>
        </form>
      )}

      {data.years.length === 0 && <p>{t("common.noData")}</p>}
      {data.years.map((y) => (
        <section key={y.id} className={`panel ${flash(y.id)}`}>
          <div className="panel-head">
            <h2>
              {y.label} {y.is_current && <span className="pill gold">{t("common.current")}</span>}{" "}
              {y.is_closed && <span className="pill">{t("common.closed")}</span>}
            </h2>
            {editable && (
              <div className="row-actions">
                {!y.is_current && <button type="button" className="btn-small" onClick={() => setCurrent(y.id)}>{t("years.setCurrent")}</button>}
                <button type="button" className="btn-small secondary" onClick={() => toggleClosed(y)}>
                  {y.is_closed ? t("years.reopen") : t("years.close")}
                </button>
              </div>
            )}
          </div>
          <div className="tablewrap edit-cards edit-cards-pair">
            <table className="stack">
              <thead>
                <tr><th></th><th>{t("common.start")}</th><th>{t("common.end")}</th><th><span className="sr-only">{t("common.actions")}</span></th></tr>
              </thead>
              <tbody>
                {data.semesters.filter((s) => s.academic_year_id === y.id).map((s) => (
                  <SemesterRow key={`${s.id}-${s.start_date}-${s.end_date}-${s.is_locked}`} sem={s} editable={editable} onDone={reload} notice={notice} />
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </>
  );
}
