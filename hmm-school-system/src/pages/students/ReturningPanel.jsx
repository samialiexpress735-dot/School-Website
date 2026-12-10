// Registration of a student who is already in the system (blueprint 4.3.1, update 1): search, read last year's result
// from the system, suggest the enrollment, enroll for the year. Nothing about the student is typed again.
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../../lib/supabase.js";
import { useAuth } from "../../lib/AuthContext.jsx";
import { useLang } from "../../i18n/index.jsx";
import { useQuery, Loading, LoadError, pick } from "../../lib/ui.jsx";
import { loadMarksReference } from "../../lib/marksData.js";
import { loadCteTracks } from "../../lib/cteData.js";
import { searchStudents, loadReturning } from "../../lib/returning.js";
import { needsReason, returningScore } from "../../lib/studentKind.js";
import RankPicker from "../../components/RankPicker.jsx";

const nameOf = (s, lang) => (lang === "am" && s.first_name_am ? [s.first_name_am, s.father_name_am, s.grandfather_name_am] : [s.first_name, s.father_name, s.grandfather_name]).filter(Boolean).join(" ");

export default function ReturningPanel({ onBack }) {
  const { t, lang } = useLang();
  const r = (k, p) => t(`returning.${k}`, p);
  const { profile } = useAuth();
  const ref = useQuery(() => loadMarksReference(profile?.id), [profile?.id]);
  const trQ = useQuery(() => loadCteTracks(), []);
  const [text, setText] = useState("");
  const [found, setFound] = useState(null);
  const [searching, setSearching] = useState(false);
  const [searchErr, setSearchErr] = useState("");
  const [yearId, setYearId] = useState("");
  const [picked, setPicked] = useState(null);
  const [info, setInfo] = useState(null); // loadReturning result
  const [loadErr, setLoadErr] = useState("");
  const [form, setForm] = useState({ gradeId: "", streamId: "", status: "promoted", sectionId: "", reason: "", entry: "", ranks: ["", "", "", ""] });
  const [errs, setErrs] = useState([]);
  const [saving, setSaving] = useState(false);
  const [saveErr, setSaveErr] = useState("");
  const [done, setDone] = useState(null);

  const years = (ref.data?.years || []).filter((y) => !y.is_closed);
  const effYearId = yearId || (years.find((y) => y.is_current) || years[0])?.id || "";
  const grades = ref.data?.grades || [];
  const streams = ref.data?.streams || [];
  const sections = useQuery(
    () => (effYearId ? supabase.from("sections").select("id,name,shift,grade_id,stream_id").eq("academic_year_id", effYearId).is("cte_subject_id", null) : { data: [] }),
    [effYearId]
  );

  async function search(e) {
    e?.preventDefault();
    setSearching(true); setSearchErr(""); setPicked(null); setInfo(null); setDone(null);
    const res = await searchStudents(text);
    setSearching(false);
    if (res.error) return setSearchErr(res.error.message || "?");
    setFound(res.data);
  }

  async function choose(s, forYear = effYearId) {
    setPicked(s); setInfo(null); setLoadErr(""); setErrs([]); setSaveErr("");
    const res = await loadReturning({ userId: profile?.id, studentId: s.id, yearId: forYear, refData: ref.data });
    if (res.error) return setLoadErr(res.error.message || "?");
    const d = res.data;
    setInfo(d);
    const sg = d.result?.suggestion;
    const g = sg?.gradeNo ? grades.find((x) => x.number === sg.gradeNo) : null;
    const prevStream = d.previous?.stream_id;
    const general = streams.find((x) => x.code === "general")?.id || "";
    setForm({
      gradeId: g?.id || "", status: sg?.status || "promoted", sectionId: "", reason: "", entry: "", ranks: ["", "", "", ""],
      // a stream carries over for a student staying in Grade 11 or 12 or moving from 11 to 12; Grade 10 to 11 is chosen again
      streamId: g && g.number <= 10 ? general : g && d.previous && prevGrade(d, grades) >= 11 ? prevStream || "" : "",
    });
  }
  const prevGrade = (d, gs) => gs.find((g) => g.id === d.previous?.grade_id)?.number || 0;

  const grade = grades.find((g) => g.id === form.gradeId);
  const sg = info?.result?.suggestion || null;
  const chosen = { gradeNo: grade?.number ?? null, status: form.status };
  const reasonNeeded = sg ? needsReason(sg, chosen) : Boolean(info?.previous && !sg?.decision && grade);
  const isCte = grade?.number === 11 || grade?.number === 12;
  const keptTrack = grade?.number === 12 ? info?.lastTrack || null : null;
  const tracks = trQ.data?.tracks || [];
  const needsChoice = isCte && !keptTrack && tracks.length > 0;
  const score = info?.result ? returningScore({ average: info.result.average, complete: info.result.complete }) : { needsEntry: true };
  const ranksOk = form.ranks.every(Boolean) && new Set(form.ranks).size === form.ranks.length;

  const sectionOptions = (sections.data || []).filter((s) => {
    if (s.grade_id !== form.gradeId) return false;
    const key = (id) => streams.find((x) => x.id === id && x.code !== "general")?.id || null;
    return key(s.stream_id) === key(grade && grade.number <= 10 ? null : form.streamId);
  });

  async function save() {
    setSaveErr("");
    const e = [];
    if (!grade) e.push("grade");
    else if (grade.number >= 11 && !form.streamId) e.push("stream");
    if (grade && reasonNeeded && !form.reason.trim()) e.push("reason");
    if (needsChoice && !ranksOk) e.push("ranks");
    if (needsChoice && score.needsEntry && (form.entry === "" || Number(form.entry) < 0 || Number(form.entry) > 100)) e.push("entry");
    setErrs(e);
    if (e.length) return;
    setSaving(true);
    const streamId = grade.number <= 10 ? streams.find((x) => x.code === "general")?.id || null : form.streamId;
    const ins = await supabase.from("enrollments").insert({
      student_id: picked.id, academic_year_id: effYearId, grade_id: grade.id, stream_id: streamId,
      section_id: form.sectionId || null, status: form.status, entry_note: reasonNeeded ? form.reason.trim() : null,
    }).select("id").single();
    if (ins.error) { setSaving(false); return setSaveErr(ins.error.message); }
    let cteWarning = "";
    if (needsChoice) {
      const entry = score.fromSystem ? score.score : Number(form.entry);
      const c = await supabase.rpc("save_cte_choices", { p_enrollment: ins.data.id, p_ranks: form.ranks, p_entry_score: entry });
      if (c.error) cteWarning = c.error.message || "?";
    }
    setSaving(false);
    setDone({ cteWarning, year: years.find((y) => y.id === effYearId)?.label });
  }

  if (ref.loading) return <Loading />;
  if (ref.error || !ref.data) return <LoadError />;

  if (done) {
    return (
      <div className="notice success" role="status">
        <h2>{r("saved")}</h2>
        <p>{r("savedOpen", { year: done.year })}</p>
        {done.cteWarning && <p className="flash warn" role="alert">{r("cteFailed", { detail: done.cteWarning })}</p>}
        <div className="row-actions">
          <Link className="btn-small linkbtn" to={`/${lang}/students/${picked.id}`}>{r("openProfile")}</Link>
          <button type="button" className="btn-small secondary" onClick={() => { setDone(null); setPicked(null); setInfo(null); setFound(null); setText(""); }}>{t("students.wizard.another")}</button>
        </div>
      </div>
    );
  }

  const res = info?.result;
  const decisionLabel = res?.decided ? r("decisionSaved") : r("decisionCalc");
  const decisionKey = res?.decided || res?.suggested || null;
  const statusLabel = (k) => t(`students.enrollStatuses.${k}`);
  const err = (k) => errs.includes(k);

  return (
    <section className="panel step-enter">
      <div className="panel-head">
        <h2>{r("title")}</h2>
        <button type="button" className="btn-small secondary" onClick={onBack}>{t("students.wizard.type.change")}</button>
      </div>

      <div className="formgrid">
        <div>
          <label htmlFor="rt_year">{r("enrollYear")}</label>
          <select id="rt_year" value={effYearId} onChange={(e) => { setYearId(e.target.value); if (picked) choose(picked, e.target.value); }}>
            {years.map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
          </select>
        </div>
      </div>

      <form className="searchbar" onSubmit={search} role="search">
        <label htmlFor="rt_q">{r("searchLabel")}</label>
        <div className="row-actions">
          <input id="rt_q" type="search" value={text} onChange={(e) => setText(e.target.value)} />
          <button type="submit" className="btn-small" disabled={searching || text.trim().length < 2} aria-busy={searching}>{r("searchGo")}</button>
        </div>
      </form>
      {searchErr && <p className="flash error" role="alert">{t("common.saveFailed", { detail: searchErr })}</p>}
      {found && found.length === 0 && <p className="flash warn" role="status">{r("noMatch")}</p>}
      {found && found.length > 0 && !picked && (
        <ul className="picklist">
          {found.map((s) => {
            const last = s.enrollments[0];
            return (
              <li key={s.id}>
                <span><strong>{nameOf(s, lang)}</strong> · {s.student_code}
                  <br /><span className="muted small">{r("lastYear")}: {last ? `${last.academic_years?.label} · ${pick(grades.find((g) => g.id === last.grade_id) || {}, lang)}${last.sections?.name ? ` · ${last.sections.name}` : ""} · ${statusLabel(last.status)}` : r("noEnrollment")}</span></span>
                <button type="button" className="btn-small" onClick={() => choose(s)}>{r("pick")}</button>
              </li>
            );
          })}
        </ul>
      )}

      {picked && (
        <div className="subpanel" aria-live="polite">
          <div className="panel-head">
            <h3>{nameOf(picked, lang)} · <span className="code">{picked.student_code}</span></h3>
            <button type="button" className="btn-small secondary" onClick={() => { setPicked(null); setInfo(null); }}>{t("students.wizard.type.change")}</button>
          </div>
          {loadErr && <p className="flash error" role="alert">{t("common.saveFailed", { detail: loadErr })}</p>}
          {!info && !loadErr && <Loading />}

          {info?.already && (
            <p className="flash warn" role="status">
              {r("already", { year: info.year.label, grade: grades.find((g) => g.id === info.already.grade_id)?.number })}{" "}
              <Link to={`/${lang}/students/${picked.id}`}>{r("openProfile")}</Link>
            </p>
          )}

          {info && !info.already && (
            <>
              <h4>{r("resultTitle")}</h4>
              {!info.previous || !res ? <p className="muted">{r("noResult")}</p> : (
                <dl className="review">
                  <div><dt>{r("lastYear")}</dt><dd>{info.previous.academic_years?.label} · {pick(grades.find((g) => g.id === info.previous.grade_id) || {}, lang)}{info.previous.sections?.name ? ` · ${info.previous.sections.name}` : ""}</dd></div>
                  <div><dt>{r("average")}</dt><dd>{res.average != null ? `${res.average} / 100` : "—"} · {res.complete ? r("complete") : r("incomplete")}</dd></div>
                  <div><dt>{decisionLabel}</dt><dd>{decisionKey ? r(`decisions.${decisionKey}`) : "—"}</dd></div>
                </dl>
              )}
              {sg?.graduated && <p className="flash warn" role="status">{r("graduatedNote")}</p>}
              {sg?.withdrawn && <p className="flash warn" role="status">{r("withdrawnNote")}</p>}
              {sg?.gradeNo && <p className="muted">{r("suggestion", { grade: sg.gradeNo, status: statusLabel(sg.status) })}</p>}
              {!sg?.gradeNo && !sg?.graduated && <p className="muted">{r("noSuggestion")}</p>}

              {!sg?.graduated && (
                <>
                  <div className="formgrid">
                    <div>
                      <label htmlFor="rt_grade">{r("grade")} *</label>
                      <select id="rt_grade" value={form.gradeId} aria-invalid={err("grade") ? "true" : undefined}
                        onChange={(e) => setForm((f) => ({ ...f, gradeId: e.target.value, sectionId: "", streamId: grades.find((g) => g.id === e.target.value)?.number <= 10 ? streams.find((x) => x.code === "general")?.id || "" : f.streamId, ranks: ["", "", "", ""] }))}>
                        <option value="">—</option>
                        {grades.map((g) => <option key={g.id} value={g.id}>{pick(g, lang)}</option>)}
                      </select>
                    </div>
                    {grade && grade.number >= 11 && (
                      <div>
                        <label htmlFor="rt_stream">{r("stream")} *</label>
                        <select id="rt_stream" value={form.streamId} aria-invalid={err("stream") ? "true" : undefined} onChange={(e) => setForm((f) => ({ ...f, streamId: e.target.value, sectionId: "" }))}>
                          <option value="">—</option>
                          {streams.filter((s) => s.code !== "general").map((s) => <option key={s.id} value={s.id}>{pick(s, lang)}</option>)}
                        </select>
                      </div>
                    )}
                    <div>
                      <label htmlFor="rt_status">{r("status")}</label>
                      <select id="rt_status" value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}>
                        {["promoted", "repeater", "new", "transfer_in"].map((k) => <option key={k} value={k}>{statusLabel(k)}</option>)}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="rt_section">{r("section")}</label>
                      <select id="rt_section" value={form.sectionId} onChange={(e) => setForm((f) => ({ ...f, sectionId: e.target.value }))}>
                        <option value="">{t("students.wizard.noSection")}</option>
                        {sectionOptions.map((s) => <option key={s.id} value={s.id}>{s.name} · {t(`sections.shifts.${s.shift}`)}</option>)}
                      </select>
                    </div>
                  </div>
                  {(err("grade") || err("stream")) && <p className="flash error" role="alert">{r("errChoose", { stream: grade && grade.number >= 11 ? r("errStream") : "" })}</p>}

                  {reasonNeeded && (
                    <div>
                      <label htmlFor="rt_reason">{r("reason")} *</label>
                      <textarea id="rt_reason" rows={2} value={form.reason} aria-invalid={err("reason") ? "true" : undefined} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} />
                      <p className="muted small">{r("reasonHelp")}</p>
                      {err("reason") && <p className="field-error" role="alert">{r("reasonRequired")}</p>}
                    </div>
                  )}

                  {isCte && (
                    <fieldset className="panel cte-choice">
                      <legend>{r("cteTitle")}{needsChoice ? " *" : ""}</legend>
                      {keptTrack ? (
                        <p>{r("cteKept", { track: pick(tracks.find((x) => x.id === keptTrack) || {}, lang) || "—" })}</p>
                      ) : trQ.loading ? <Loading /> : trQ.error ? <p className="flash error" role="alert">{t("cte.loadFailed")}</p> : tracks.length === 0 ? <p className="flash warn">{t("cte.notSetUp")}</p> : (
                        <>
                          <p className="muted">{t("cte.registerHelp")}</p>
                          <RankPicker tracks={tracks} value={form.ranks} invalid={err("ranks")} onChange={(ranks) => setForm((f) => ({ ...f, ranks }))} />
                          <p className="muted small">{t("cte.pickHelp")}</p>
                          {err("ranks") && <p className="flash error" role="alert">{t("cte.errRanks")}</p>}
                          {score.fromSystem ? <p className="muted small">{r("cteFromSystem", { avg: score.score })}</p> : (
                            <div className="formgrid">
                              <div>
                                <label htmlFor="rt_entry">{t("cte.entryScore")} *</label>
                                <input id="rt_entry" type="number" min="0" max="100" step="0.01" value={form.entry} aria-invalid={err("entry") ? "true" : undefined} onChange={(e) => setForm((f) => ({ ...f, entry: e.target.value }))} />
                                <p className="muted small">{r("cteEntry")}</p>
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </fieldset>
                  )}

                  {saveErr && <p className="flash error" role="alert">{t("common.saveFailed", { detail: saveErr })}</p>}
                  <div className="row-actions wizard-actions">
                    <button type="button" className="btn-small" onClick={save} disabled={saving} aria-busy={saving}>{saving ? r("saving") : r("save")}</button>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
