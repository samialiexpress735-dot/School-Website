import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../../lib/supabase.js";
import { useAuth } from "../../lib/AuthContext.jsx";
import { useLang } from "../../i18n/index.jsx";
import { useQuery, useNotice, Notice, LoadError, Loading, pick, fullName } from "../../lib/ui.jsx";
import { can, SECTION_EDITORS } from "../../lib/roles.js";
import { useConfirm } from "../../components/Dialogs.jsx";
import { loadMarksReference } from "../../lib/marksData.js";
import { loadCteTracks, loadCteSections, loadCteStudents, loadLastYearScores, loadLastTracks } from "../../lib/cteData.js";
import { allocateKept, allocateRounds, rankingScore } from "../../lib/cte.js";
import { fmt } from "../../lib/marksData.js";

const four = (a) => Array.from({ length: 4 }, (_, i) => a?.[i] || "");
const ranksOk = (r) => r.every(Boolean) && new Set(r).size === r.length;

// One student's four choices and entry score. A student who already has a seat is read-only.
function ChoiceRow({ row, tracks, last, editable, onSaved, notice }) {
  const { t, lang } = useLang();
  const [ranks, setRanks] = useState(four(row.choice?.ranks));
  const [entry, setEntry] = useState(row.choice?.entry_score ?? "");
  const [busy, setBusy] = useState(false);
  const seated = Boolean(row.placement?.section_id);
  const dirty = JSON.stringify(ranks) !== JSON.stringify(four(row.choice?.ranks)) || String(entry) !== String(row.choice?.entry_score ?? "");
  const sc = rankingScore({ lastAverage: last?.overall, lastComplete: last?.complete, entryScore: row.choice?.entry_score });

  async function save() {
    notice.clear();
    if (!ranksOk(ranks)) return notice.fail(null, t("cte.errRanks"));
    setBusy(true);
    const { error } = await supabase.rpc("save_cte_choices", { p_enrollment: row.id, p_ranks: ranks, p_entry_score: entry === "" ? null : Number(entry) });
    setBusy(false);
    error ? notice.fail(error) : (notice.ok(), onSaved());
  }

  return (
    <>
      {ranks.map((r, i) => (
        <td key={i}>
          <select aria-label={t("cte.choiceN", { n: i + 1 })} value={r} disabled={!editable || seated} onChange={(e) => setRanks((x) => x.map((v, j) => (j === i ? e.target.value : v)))}>
            <option value="">—</option>
            {tracks.map((tr) => <option key={tr.id} value={tr.id}>{pick(tr, lang)}</option>)}
          </select>
        </td>
      ))}
      <td>
        <input type="number" min="0" max="100" step="0.01" className="narrow" aria-label={t("cte.entryScore")} value={entry} disabled={!editable || seated} onChange={(e) => setEntry(e.target.value)} />
      </td>
      <td>
        {sc.score === null ? <span className="muted">{t("cte.source.none")}</span> : <>{fmt(sc.score, 1)} <span className="muted small">({t(`cte.source.${sc.source}`)})</span></>}
      </td>
      <td className="row-actions">
        {editable && !seated && <button type="button" className="btn-small" disabled={busy || !dirty} onClick={save}>{t("common.save")}</button>}
      </td>
    </>
  );
}

export default function CtePage() {
  const { t, lang } = useLang();
  const { profile } = useAuth();
  const confirm = useConfirm();
  const notice = useNotice();
  const editable = can(profile, SECTION_EDITORS);
  const [yearId, setYearId] = useState("");
  const [gradeNo, setGradeNo] = useState(11);
  const [preview, setPreview] = useState(null);
  const [saving, setSaving] = useState(false);
  const [hand, setHand] = useState({ enrollmentId: "", sectionId: "", reason: "" });

  const ref = useQuery(() => loadMarksReference(profile?.id), [profile?.id]);
  const trQ = useQuery(() => loadCteTracks(), []);
  useEffect(() => {
    if (ref.data && !yearId) setYearId((ref.data.years.find((y) => y.is_current) || ref.data.years[0])?.id || "");
  }, [ref.data, yearId]);

  const grade = ref.data?.grades.find((g) => g.number === gradeNo);
  const secQ = useQuery(() => (yearId ? loadCteSections(yearId) : { data: [] }), [yearId]);
  const stuQ = useQuery(() => (yearId && grade ? loadCteStudents({ yearId, gradeId: grade.id }) : { data: null }), [yearId, grade?.id]);
  const lastQ = useQuery(async () => {
    if (!ref.data || !stuQ.data) return { data: new Map() };
    const studentIds = stuQ.data.enrollments.map((e) => e.student_id);
    return gradeNo === 11 ? loadLastYearScores({ refData: ref.data, yearId, studentIds }) : loadLastTracks({ refData: ref.data, yearId, studentIds });
  }, [yearId, gradeNo, ref.data, stuQ.data]);

  const tracks = trQ.data?.tracks || [];
  const trackName = (id) => pick(tracks.find((x) => x.id === id), lang);
  const gradeSections = useMemo(() => (secQ.data || []).filter((s) => s.grade_id === grade?.id), [secQ.data, grade?.id]);
  const trackSections = useMemo(
    () => Object.fromEntries(tracks.map((tr) => [tr.id, gradeSections.filter((s) => s.cte_subject_id === tr.id).map((s) => ({ id: s.id, name: s.name, capacity: s.capacity, placed: s.placed }))])),
    [tracks, gradeSections]
  );

  useEffect(() => setPreview(null), [yearId, gradeNo]);

  if (ref.loading || trQ.loading) return <Loading />;
  if (ref.error || trQ.error) return <LoadError />;
  if (!trQ.data.department || tracks.length === 0) return <p className="flash warn">{t("cte.notSetUp")}</p>;

  const years = ref.data.years;
  const year = years.find((y) => y.id === yearId);
  const rows = (stuQ.data?.enrollments || [])
    .map((e) => ({ ...e, choice: stuQ.data.choices.get(e.id) || null, placement: stuQ.data.placements.get(e.id) || null }))
    .sort((a, b) => fullName(a.students, "en").localeCompare(fullName(b.students, "en")));
  const lastMap = lastQ.data || new Map();
  const seated = (r) => Boolean(r.placement?.section_id);
  const unplacedRows = rows.filter((r) => r.placement?.source === "unplaced");
  const missing = gradeNo === 11 ? rows.filter((r) => !r.choice) : [];
  const candidates = rows.filter((r) => !seated(r));
  const noTrack = gradeNo === 12 ? candidates.filter((r) => !lastMap.get(r.student_id)) : [];
  const sectionName = (id) => gradeSections.find((s) => s.id === id)?.name || "";
  const seatText = (r) => {
    const p = r.placement;
    if (p?.section_id) {
      const how = p.source === "manual" ? t("cte.how.manual") : p.round > 0 ? t("cte.choiceN", { n: p.round }) : t("cte.how.kept");
      return `${trackName(p.subject_id)} · ${sectionName(p.section_id)} (${how})`;
    }
    return p?.source === "unplaced" ? t("cte.noSeat") : "—";
  };

  function runPreview() {
    notice.clear();
    const seed = `${year?.label}-G${gradeNo}-${new Date().toISOString()}`;
    let res;
    if (gradeNo === 11) {
      const students = candidates.map((r) => {
        const last = lastMap.get(r.student_id);
        const sc = rankingScore({ lastAverage: last?.overall, lastComplete: last?.complete, entryScore: r.choice.entry_score });
        return { enrollmentId: r.id, ranks: r.choice.ranks, score: sc.score, entryScore: r.choice.entry_score === null ? null : Number(r.choice.entry_score), source: sc.source };
      });
      res = { ...allocateRounds({ students, tracks: trackSections, seed }), students };
    } else {
      const students = candidates.filter((r) => lastMap.get(r.student_id)).map((r) => ({ enrollmentId: r.id, trackId: lastMap.get(r.student_id) }));
      const k = allocateKept({ students, tracks: trackSections });
      res = { ...k, unplaced: [...k.unplaced, ...noTrack.map((r) => r.id)], stats: null, students: [] };
    }
    setPreview({ ...res, seed });
  }

  async function saveAllocation() {
    const placed = preview.placements.length;
    const none = preview.unplaced.length;
    const ok = await confirm({
      title: t("cte.confirm.title"), body: t("cte.confirm.body", { placed, none }), confirmLabel: t("cte.confirm.ok", { n: placed }),
    });
    if (!ok) return;
    setSaving(true);
    const items = preview.placements.map((p) => ({ enrollment_id: p.enrollmentId, subject_id: p.subjectId, section_id: p.sectionId, round: p.round }));
    const { error } = await supabase.rpc("apply_cte_allocation", { p_items: items, p_unplaced: preview.unplaced, p_seed: preview.seed });
    setSaving(false);
    if (error) return notice.fail(error);
    notice.ok();
    setPreview(null);
    secQ.reload();
    stuQ.reload();
  }

  async function placeByHand(e) {
    e.preventDefault();
    notice.clear();
    const { error } = await supabase.rpc("cte_manual_place", { p_enrollment: hand.enrollmentId, p_section: hand.sectionId, p_reason: hand.reason });
    if (error) return notice.fail(error);
    notice.ok();
    setHand({ enrollmentId: "", sectionId: "", reason: "" });
    secQ.reload();
    stuQ.reload();
  }

  const reloadAll = () => { stuQ.reload(); secQ.reload(); };
  const totalSeats = Object.values(trackSections).flat().reduce((n, s) => n + s.capacity, 0);
  const noNames = (ids) => ids.map((id) => fullName(rows.find((r) => r.id === id)?.students, lang)).filter(Boolean);

  return (
    <>
      <p className="muted">{t("cte.intro")}</p>
      <Notice notice={notice.notice} />
      {!editable && <p className="muted">{t("common.readOnly")}</p>}

      <div className="panel toolbar">
        <label>
          <span className="small muted">{t("common.academicYear")}</span>
          <select value={yearId} onChange={(e) => setYearId(e.target.value)}>{years.map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}</select>
        </label>
        <label>
          <span className="small muted">{t("common.grade")}</span>
          <select value={gradeNo} onChange={(e) => setGradeNo(Number(e.target.value))}>
            {[11, 12].map((n) => <option key={n} value={n}>{pick(ref.data.grades.find((g) => g.number === n), lang)}</option>)}
          </select>
        </label>
      </div>

      {unplacedRows.length > 0 && (
        <p className="flash error" role="alert">{t("cte.alertUnplaced", { n: unplacedRows.length })} <Link to={`/${lang}/structure/sections`}>{t("cte.createSections")}</Link></p>
      )}

      <div className="panel">
        <h2>{t("cte.seatsTitle")}</h2>
        {secQ.loading ? <Loading /> : (
          <div className="tablewrap">
            <table>
              <thead><tr><th>{t("cte.track")}</th><th>{t("cte.sections")}</th><th>{t("cte.seats")}</th><th>{t("cte.seated")}</th><th>{t("cte.free")}</th></tr></thead>
              <tbody>
                {tracks.map((tr) => {
                  const list = trackSections[tr.id] || [];
                  const seats = list.reduce((n, s) => n + s.capacity, 0);
                  const used = list.reduce((n, s) => n + s.placed, 0);
                  return (
                    <tr key={tr.id}>
                      <th scope="row">{pick(tr, lang)}</th>
                      <td>{list.length ? list.map((s) => s.name).join(", ") : <span className="muted">{t("cte.noSections")}</span>}</td>
                      <td>{seats}</td><td>{used}</td><td>{seats - used}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="muted small">{t("cte.seatsHelp")} <Link to={`/${lang}/structure/sections`}>{t("cte.createSections")}</Link></p>
      </div>

      {stuQ.loading || lastQ.loading ? <Loading shape="table" /> : stuQ.error || lastQ.error ? <LoadError /> : (
        <>
          {gradeNo === 11 && (
            <div className="panel">
              <h2>{t("cte.choicesTitle")}</h2>
              {rows.length === 0 ? <p>{t("common.noData")}</p> : (
                <>
                  {missing.length > 0 && <p className="flash warn" role="status">{t("cte.missingChoices", { n: missing.length })}</p>}
                  <div className="tablewrap">
                    <table>
                      <thead>
                        <tr>
                          <th>{t("cte.student")}</th>
                          {[1, 2, 3, 4].map((n) => <th key={n}>{t("cte.choiceN", { n })}</th>)}
                          <th>{t("cte.entryScore")}</th><th>{t("cte.rankingMark")}</th><th><span className="sr-only">{t("common.actions")}</span></th><th>{t("cte.seat")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((r) => (
                          <tr key={r.id}>
                            <th scope="row">{fullName(r.students, lang)} <span className="muted small">{r.students.student_code}</span></th>
                            <ChoiceRow key={`${r.id}-${r.choice?.updated_at || ""}`} row={r} tracks={tracks} last={lastMap.get(r.student_id)} editable={editable} onSaved={reloadAll} notice={notice} />
                            <td>{seatText(r)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="muted small">{t("cte.entryHelp")}</p>
                </>
              )}
            </div>
          )}

          {gradeNo === 12 && (
            <div className="panel">
              <h2>{t("cte.keptTitle")}</h2>
              <p className="muted">{t("cte.keptHelp")}</p>
              {rows.length === 0 ? <p>{t("common.noData")}</p> : (
                <div className="tablewrap">
                  <table>
                    <thead><tr><th>{t("cte.student")}</th><th>{t("cte.lastTrack")}</th><th>{t("cte.seat")}</th></tr></thead>
                    <tbody>
                      {rows.map((r) => (
                        <tr key={r.id}>
                          <th scope="row">{fullName(r.students, lang)} <span className="muted small">{r.students.student_code}</span></th>
                          <td>{lastMap.get(r.student_id) ? trackName(lastMap.get(r.student_id)) : <span className="muted">—</span>}</td>
                          <td>{seatText(r)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {editable && (
            <div className="panel">
              <h2>{t("cte.allocateTitle")}</h2>
              <p className="muted">{gradeNo === 11 ? t("cte.allocateHelp") : t("cte.allocateHelp12")}</p>
              {missing.length > 0 && <p className="flash warn" role="status">{t("cte.waitChoices", { n: missing.length })}</p>}
              {noTrack.length > 0 && <p className="flash warn" role="status">{t("cte.noLastTrack", { n: noTrack.length })}</p>}
              <p className="small muted">{t("cte.counts", { students: candidates.length, seats: totalSeats })}</p>
              <button type="button" className="btn-small" disabled={missing.length > 0 || candidates.length === 0} onClick={runPreview}>{t("cte.preview")}</button>

              {preview && (
                <div className="step-enter">
                  <h3>{t("cte.previewTitle")}</h3>
                  {preview.stats && (
                    <div className="tablewrap">
                      <table>
                        <thead><tr><th>{t("cte.track")}</th><th>{t("cte.accepted")}</th><th>{t("cte.byRound")}</th><th>{t("cte.lowest")}</th></tr></thead>
                        <tbody>
                          {tracks.map((tr) => {
                            const s = preview.stats[tr.id];
                            return (
                              <tr key={tr.id}>
                                <th scope="row">{pick(tr, lang)}</th>
                                <td>{s.accepted}</td>
                                <td>{[1, 2, 3, 4].filter((n) => s.byRound[n]).map((n) => `${t("cte.choiceN", { n })}: ${s.byRound[n]}`).join(" · ") || "—"}</td>
                                <td>{s.lowestScore === null ? "—" : fmt(s.lowestScore, 1)}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                  <p>{t("cte.previewSummary", { placed: preview.placements.length, none: preview.unplaced.length })}</p>
                  {preview.students?.some((s) => s.source === "none") && <p className="flash warn" role="status">{t("cte.noMarkWarning", { n: preview.students.filter((s) => s.source === "none").length })}</p>}
                  {preview.unplaced.length > 0 && (
                    <div className="flash warn" role="status">
                      <strong>{t("cte.willBeUnplaced")}</strong> {noNames(preview.unplaced).join(", ")}
                      <div>{t("cte.alertHelp")}</div>
                    </div>
                  )}
                  <button type="button" className="btn-small" disabled={saving || (preview.placements.length === 0 && preview.unplaced.length === 0)} aria-busy={saving} onClick={saveAllocation}>{t("cte.saveAllocation")}</button>
                  <p className="muted small">{t("cte.finalNote")}</p>
                </div>
              )}
            </div>
          )}

          {editable && rows.length > 0 && (
            <form className="panel formgrid" onSubmit={placeByHand}>
              <h2>{t("cte.handTitle")}</h2>
              <div>
                <label htmlFor="h_stu">{t("cte.student")}</label>
                <select id="h_stu" required value={hand.enrollmentId} onChange={(e) => setHand((h) => ({ ...h, enrollmentId: e.target.value }))}>
                  <option value="">—</option>
                  {[...unplacedRows, ...rows.filter((r) => r.placement?.source !== "unplaced")].map((r) => <option key={r.id} value={r.id}>{fullName(r.students, lang)}{r.placement?.source === "unplaced" ? ` (${t("cte.noSeat")})` : ""}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="h_sec">{t("cte.section")}</label>
                <select id="h_sec" required value={hand.sectionId} onChange={(e) => setHand((h) => ({ ...h, sectionId: e.target.value }))}>
                  <option value="">—</option>
                  {gradeSections.map((s) => <option key={s.id} value={s.id}>{trackName(s.cte_subject_id)} · {s.name} ({s.placed}/{s.capacity})</option>)}
                </select>
              </div>
              <div className="full">
                <label htmlFor="h_why">{t("cte.reason")}</label>
                <input id="h_why" required minLength={5} value={hand.reason} onChange={(e) => setHand((h) => ({ ...h, reason: e.target.value }))} />
              </div>
              <div className="formgrid-action"><button type="submit" className="btn-small">{t("cte.place")}</button></div>
              <p className="muted small full">{t("cte.handHelp")}</p>
            </form>
          )}
        </>
      )}
    </>
  );
}
