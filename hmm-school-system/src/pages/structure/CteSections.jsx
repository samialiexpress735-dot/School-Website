import { useState } from "react";
import { supabase } from "../../lib/supabase.js";
import { useLang } from "../../i18n/index.jsx";
import { useQuery, Loading, LoadError, pick, useRowFlash } from "../../lib/ui.jsx";
import { useConfirm } from "../../components/Dialogs.jsx";
import { loadCteSections, loadCteTracks } from "../../lib/cteData.js";

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
function nameAt(index) {
  let n = index;
  let out = "";
  do {
    out = LETTERS[n % 26] + out;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return out;
}

// CTE sections (blueprint 4.12): one set of sections per track, in Grades 11 and 12 only, each with a capacity.
// The seats of a track are the total capacity of its sections. Made by the same people who make normal sections.
export default function CteSections({ yearId, grades, editable, notice }) {
  const confirm = useConfirm();
  const { t, lang } = useLang();
  const [gradeNo, setGradeNo] = useState(11);
  const [trackId, setTrackId] = useState("");
  const [shift, setShift] = useState("morning");
  const [count, setCount] = useState(1);
  const [capacity, setCapacity] = useState("");
  const trQ = useQuery(() => loadCteTracks(), []);
  const secQ = useQuery(() => (yearId ? loadCteSections(yearId) : { data: [] }), [yearId]);
  const flash = useRowFlash(secQ.data, yearId);

  if (trQ.loading || secQ.loading) return <Loading />;
  if (trQ.error || secQ.error) return <LoadError />;
  const tracks = trQ.data.tracks;
  if (!trQ.data.department || tracks.length === 0) return <p className="flash warn">{t("cte.notSetUp")}</p>;
  const grade = grades.find((g) => g.number === gradeNo);
  const track = tracks.find((x) => x.id === trackId) || tracks[0];

  async function add(e) {
    e.preventDefault();
    notice.clear();
    const n = Number(count);
    const cap = Number(capacity);
    if (!Number.isInteger(n) || n < 1) return notice.fail(null, t("sections.invalidCount"));
    if (!Number.isInteger(cap) || cap < 1) return notice.fail(null, t("cte.capacityRequired"));
    const used = new Set(secQ.data.filter((s) => s.grade_id === grade.id && s.cte_subject_id === track.id && s.shift === shift).map((s) => s.name));
    const names = [];
    for (let i = 0; names.length < n; i += 1) if (!used.has(nameAt(i))) names.push(nameAt(i));
    const rows = names.map((name) => ({ academic_year_id: yearId, grade_id: grade.id, stream_id: null, cte_subject_id: track.id, shift, name, capacity: cap }));
    const { error } = await supabase.from("sections").insert(rows);
    error ? notice.fail(error) : (notice.ok(), secQ.reload());
  }

  async function saveCapacity(id, value) {
    const n = Number(value);
    if (!Number.isInteger(n) || n < 1) return notice.fail(null, t("cte.capacityRequired"));
    const { error } = await supabase.from("sections").update({ capacity: n }).eq("id", id);
    error ? notice.fail(error) : (notice.ok(), secQ.reload());
  }

  async function remove(id) {
    if (!(await confirm({ title: t("dialog.deleteSection.title"), body: t("dialog.deleteSection.body"), confirmLabel: t("dialog.deleteSection.confirm"), tone: "danger" }))) return;
    const { error } = await supabase.from("sections").delete().eq("id", id);
    if (error) return notice.fail(error, error.message?.includes("has students") ? t("sections.blocked") : undefined);
    notice.ok();
    secQ.reload();
  }

  const gNo = (id) => grades.find((g) => g.id === id)?.number ?? 0;
  const trackOrder = (id) => tracks.findIndex((x) => x.id === id);
  const sorted = [...secQ.data].sort((a, b) => gNo(a.grade_id) - gNo(b.grade_id) || trackOrder(a.cte_subject_id) - trackOrder(b.cte_subject_id) || a.shift.localeCompare(b.shift) || a.name.length - b.name.length || a.name.localeCompare(b.name));

  return (
    <div className="panel">
      <h2>{t("cte.sectionsTitle")}</h2>
      <p className="muted">{t("cte.sectionsHelp")}</p>
      {editable && (
        <form className="formgrid" onSubmit={add}>
          <div>
            <label htmlFor="cg">{t("common.grade")}</label>
            <select id="cg" value={gradeNo} onChange={(e) => setGradeNo(Number(e.target.value))}>
              {[11, 12].map((n) => <option key={n} value={n}>{pick(grades.find((g) => g.number === n), lang)}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="ct">{t("cte.track")}</label>
            <select id="ct" value={track.id} onChange={(e) => setTrackId(e.target.value)}>{tracks.map((x) => <option key={x.id} value={x.id}>{pick(x, lang)}</option>)}</select>
          </div>
          <div>
            <label htmlFor="csh">{t("sections.shift")}</label>
            <select id="csh" value={shift} onChange={(e) => setShift(e.target.value)}>{["morning", "afternoon"].map((s) => <option key={s} value={s}>{t(`sections.shifts.${s}`)}</option>)}</select>
          </div>
          <div>
            <label htmlFor="cc">{t("sections.count")}</label>
            <input id="cc" type="number" min="1" step="1" value={count} onChange={(e) => setCount(e.target.value)} />
          </div>
          <div>
            <label htmlFor="ccap">{t("sections.capacity")} *</label>
            <input id="ccap" type="number" min="1" required value={capacity} onChange={(e) => setCapacity(e.target.value)} />
          </div>
          <div className="formgrid-action"><button type="submit" className="btn-small">{t("common.add")}</button></div>
        </form>
      )}
      {sorted.length === 0 ? <p>{t("common.noData")}</p> : (
        <div className="tablewrap">
          <table>
            <thead>
              <tr><th>{t("common.grade")}</th><th>{t("cte.track")}</th><th>{t("sections.shift")}</th><th>{t("sections.section")}</th><th>{t("sections.capacity")}</th><th>{t("cte.seated")}</th><th><span className="sr-only">{t("common.actions")}</span></th></tr>
            </thead>
            <tbody>
              {sorted.map((s) => (
                <tr key={s.id} className={flash(s.id)}>
                  <td>{pick(grades.find((g) => g.id === s.grade_id), lang)}</td>
                  <td>{pick(tracks.find((x) => x.id === s.cte_subject_id), lang)}</td>
                  <td>{t(`sections.shifts.${s.shift}`)}</td>
                  <th scope="row">{s.name}</th>
                  <td><input type="number" min="1" className="narrow" aria-label={t("sections.capacity")} defaultValue={s.capacity ?? ""} disabled={!editable} onBlur={(e) => e.target.value !== String(s.capacity) && saveCapacity(s.id, e.target.value)} /></td>
                  <td>{s.placed}</td>
                  <td className="row-actions">{editable && <button type="button" className="btn-small danger" onClick={() => remove(s.id)}>{t("common.delete")}</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
