import { Link } from "react-router-dom";
import { useAuth } from "../lib/AuthContext.jsx";
import { useLang } from "../i18n/index.jsx";
import { useQuery } from "../lib/ui.jsx";
import { formatEc } from "../lib/ethiopian.js";
import { visibleModules } from "../lib/nav.js";
import { emptyStateFor, shortcutsFor, tilesFor } from "../lib/dashboard.js";
import { loadDashboardStats } from "../lib/dashboardData.js";
import NavIcon from "../components/NavIcon.jsx";
import { supabase } from "../lib/supabase.js";
import { can, SECTION_EDITORS } from "../lib/roles.js";

// Today in both calendars, for the welcome banner. The standard date is shown in the page language.
function todayLabels(lang) {
  const now = new Date();
  const iso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  let gc = iso;
  try {
    gc = now.toLocaleDateString(lang === "am" ? "am-ET" : "en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  } catch {
    /* keep the plain date */
  }
  return { ec: formatEc(iso, lang), gc };
}

const ADMINS = ["system_admin", "director", "vice_director"];

// CTE (blueprint 4.12): the people who create sections are told when students have no CTE seat, until it is fixed.
function CteAlert({ profile }) {
  const { lang, t } = useLang();
  const q = useQuery(async () => {
    if (!can(profile, SECTION_EDITORS)) return { data: 0 };
    const y = await supabase.from("academic_years").select("id").eq("is_current", true).maybeSingle();
    if (y.error || !y.data) return { data: 0 };
    const r = await supabase.from("cte_placements").select("enrollment_id,enrollments!inner(academic_year_id)", { count: "exact", head: true })
      .eq("source", "unplaced").eq("enrollments.academic_year_id", y.data.id);
    return r.error ? { data: 0 } : { data: r.count || 0 };
  }, [profile?.id, profile?.role]);
  if (!q.data) return null;
  return (
    <p className="flash error" role="alert">
      {t("cte.alertUnplaced", { n: q.data })} <Link to={`/${lang}/students/cte`}>{t("cte.openCte")}</Link>
    </p>
  );
}

export default function DashboardPage() {
  const { lang, t } = useLang();
  const { session, profile } = useAuth();
  const today = todayLabels(lang);
  const name = (lang === "am" ? profile?.full_name_am : profile?.full_name) || profile?.full_name || session?.user?.email;
  const statsQ = useQuery(() => loadDashboardStats(profile), [profile?.id, profile?.role]);
  const stats = statsQ.data;
  const empty = emptyStateFor(profile.role, stats);
  const tiles = stats ? tilesFor(profile.role, stats) : [];
  const shortcuts = shortcutsFor(profile.role);
  const modules = visibleModules(profile.role).filter((m) => m.key !== "dashboard");

  return (
    <>
      <section className="hero" aria-labelledby="welcome">
        <h1 id="welcome">{t("dashboard.welcome", { name })}</h1>
        <p>{t("dashboard.role", { role: t(`roles.${profile.role}`) })}</p>
        <p className="hero-date">
          <span>{today.ec}</span>
          <span>{today.gc}</span>
        </p>
      </section>

      <CteAlert profile={profile} />

      {empty ? (
        <EmptyState kind={empty} admin={ADMINS.includes(profile.role)} />
      ) : (
        <>
          <h2 className="section-title">{t("dashboard.tilesTitle")}</h2>
          {statsQ.loading ? (
            <ul className="stats" aria-hidden="true">
              {[0, 1, 2].map((i) => (<li key={i} className="stat skeleton" />))}
            </ul>
          ) : (
            tiles.length > 0 && (
              <ul className="stats">
                {tiles.map((x, i) => (
                  <li key={x.key} style={{ "--i": i }}>
                    <Link className="stat" to={`/${lang}/${x.to}`}>
                      <strong>{x.value}</strong>
                      <span>{t(`dashboard.tiles.${x.key}`)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )
          )}
        </>
      )}

      {shortcuts.length > 0 && (
        <>
          <h2 className="section-title">{t("dashboard.todoTitle")}</h2>
          <ul className="shortcuts">
            {shortcuts.map((s, i) => (
              <li key={s.key} style={{ "--i": i }}>
                <Link to={`/${lang}/${s.to}`}>
                  <span className="shortcut-icon"><NavIcon name={s.icon} /></span>
                  <span>
                    <strong>{t(`dashboard.shortcuts.${s.key}.name`)}</strong>
                    <small>{t(`dashboard.shortcuts.${s.key}.desc`)}</small>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      <h2 className="section-title">{t("dashboard.modulesTitle")}</h2>
      <ul className="modules">
        {modules.map((m, i) => (
          <li key={m.key} className="module" style={{ "--i": i }}>
            <div>
              <h3><Link to={`/${lang}/${m.key}`}>{t(`dashboard.modules.${m.key}.name`)}</Link></h3>
              <p>{t(`dashboard.modules.${m.key}.desc`)}</p>
            </div>
            <Link className="badge ready" to={`/${lang}/${m.key}`}>{t("dashboard.open")}</Link>
          </li>
        ))}
      </ul>
    </>
  );
}

// A friendly empty state: what is missing, why, and one clear next step (only for people who can do it).
function EmptyState({ kind, admin }) {
  const { lang, t } = useLang();
  const e = (k) => t(`dashboard.empty.${k}`);
  const body = kind === "noYear" && !admin ? e("noYearOther") : e(`${kind}Body`);
  const action = kind === "noYear" ? (admin ? { to: "structure/years", label: e("noYearAction") } : null) : kind === "noStudents" ? { to: "students/new", label: e("noStudentsAction") } : null;
  return (
    <section className="empty-state" role="status">
      <h2>{e(`${kind}Title`)}</h2>
      <p>{body}</p>
      {action && <Link className="btn" to={`/${lang}/${action.to}`}>{action.label}</Link>}
    </section>
  );
}
