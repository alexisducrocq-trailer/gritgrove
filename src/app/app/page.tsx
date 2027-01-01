import Link from "next/link";
import { hasImportedFeeling } from "@/lib/coach/context";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { ConnectDialog } from "@/components/connect-dialog";
import { LocalDoneButton } from "./local-done";
import { CantDoLink } from "./cant-do";
import { EXTERNAL_PREFIX, oauthReady } from "@/lib/intervals";
import { getHistory } from "@/lib/coach/engine";
import { AppHeader } from "./nav";
import { addDays, dayLabel, fmtMin, isRecent, isSession, loadTraining, sessionText } from "./training";
import { countSessions, upcomingSentence } from "@/lib/week-count";
import { hasRegularSession } from "@/lib/triathlon";
import { PlanView } from "./plan-view";
import { Chat } from "./chat";
import { ProposalCard } from "./proposal";
import { IntervalsPitchCard } from "@/components/intervals-pitch";
import { AskButton } from "./ask";
import { SessionFeedbackCard } from "./session-feedback";
import { SurveyCard } from "./survey";
import { shouldShowSurvey } from "@/lib/survey";
import { inArray } from "drizzle-orm";
import { getDraft } from "@/lib/coach/proposals";
import { touchActivity } from "@/lib/activity";
import { and, desc } from "drizzle-orm";
import type { ProposedWorkout } from "@/db/schema";
import { CoachAvatar } from "@/components/avatar";
import { SPORT_LABEL } from "@/lib/sports";
import { nextPlannedTest, zoneSportsFor, zoneState } from "@/lib/zone-tests";
import { PROTOCOL, SPORT_TITLE, feelOnly, type ZoneSport } from "@/lib/zones";

export const metadata = { title: "Mon coach" };

const WEEKDAY = ["L", "M", "M", "J", "V", "S", "D"];

/** Fraîcheur (condition moins fatigue) traduite en une phrase pour un débutant. */
function formeVerdict(tsb: number) {
  if (tsb < -30) return "Tu en fais beaucoup en ce moment. Pense à lever le pied.";
  if (tsb < -10) return "Tu encaisses bien, c'est voulu.";
  if (tsb <= 5) return "Tu es en équilibre entre travail et repos.";
  return "Tu es reposé, prêt à en remettre un peu.";
}

/** Premières phrases du dernier message du coach, pour la bulle d'accueil. */
function teaser(text: string) {
  const clean = text.replace(/\*\*/g, "").replace(/^#+\s*/gm, "").replace(/^\s*[-*] /gm, "").replace(/\s+/g, " ").trim();
  if (clean.length <= 170) return clean;
  const cut = clean.slice(0, 170);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf(" ! "), cut.lastIndexOf(" ? "));
  return end > 60 ? cut.slice(0, end + 1) : `${cut.slice(0, cut.lastIndexOf(" "))}...`;
}


export default async function AppPage() {
  const user = await requireUser();
  const [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.userId, user.id));
  if (!profile?.onboardedAt) redirect("/onboarding");

  const { today, icu, conn, local, hasPlan, events, acts, icuError, days, latest, regularity, showRegularity, pastWithPlan, regularityPct } = await loadTraining(user.id);

  // Ressenti : la séance la plus récente des 3 derniers jours sans réponse
  const recentActs = acts.filter((a) => a.start_date_local.slice(0, 10) >= addDays(today, -3)).sort((a, b) => b.start_date_local.localeCompare(a.start_date_local));
  const answered = recentActs.length
    ? new Set((await db.select({ id: schema.sessionFeedback.activityId }).from(schema.sessionFeedback)
        .where(and(eq(schema.sessionFeedback.userId, user.id), inArray(schema.sessionFeedback.activityId, recentActs.map((a) => String(a.id)))))).map((r) => r.id))
    : new Set<string>();
  // Le ressenti n'est demandé que si le fichier importé n'en porte pas déjà (RPE et niveau d'énergie saisis sur la montre ou dans intervals.icu).
  const toRate = recentActs.find((a) => !answered.has(String(a.id)) && !hasImportedFeeling(a));
  const daysToGoal = profile.goalDate ? Math.round((Date.parse(profile.goalDate) - Date.parse(today)) / 86400_000) : null;
  const history = await getHistory(user.id);
  const draft = await getDraft(user.id);
  // Un seul encart à la fois : le questionnaire attend qu'il n'y ait ni proposition ni ressenti à noter.
  const showSurvey = !draft && !toRate && await shouldShowSurvey(user.id, user.createdAt);
  const [lastAccepted] = await db.select({ at: schema.planProposals.acceptedAt, n: schema.planProposals.workouts })
    .from(schema.planProposals)
    .where(and(eq(schema.planProposals.userId, user.id), eq(schema.planProposals.status, "accepted")))
    .orderBy(desc(schema.planProposals.acceptedAt)).limit(1);
  const justAccepted = lastAccepted?.at && isRecent(lastAccepted.at, 10 * 60_000) ? lastAccepted.n.length : null;
  const proposedByDate = new Map<string, ProposedWorkout[]>();
  for (const w of draft?.workouts ?? []) proposedByDate.set(w.date, [...(proposedByDate.get(w.date) ?? []), w]);
  await touchActivity(user.id);

  // Test de zones : mis en avant dès qu'il est programmé
  const zoneTest = await nextPlannedTest(user.id);
  const daysToTest = zoneTest?.plannedDate ? Math.round((Date.parse(zoneTest.plannedDate) - Date.parse(today)) / 86400_000) : null;
  const showTest = zoneTest && daysToTest != null && daysToTest >= 0;
  const zonesReady = (await Promise.all(zoneSportsFor(profile.sport).map((s) => zoneState(user.id, s)))).some((z) => z.current);

  // Bloc objectif : progression entre l'inscription et le jour J
  const goalStart = (profile.onboardedAt ?? new Date()).toISOString().slice(0, 10);
  const totalWeeks = profile.goalDate ? Math.max(1, Math.ceil((Date.parse(profile.goalDate) - Date.parse(goalStart)) / (7 * 86400_000))) : 0;
  const currentWeek = Math.min(totalWeeks, Math.max(1, Math.floor((Date.parse(today) - Date.parse(goalStart)) / (7 * 86400_000)) + 1));

  // Séance du jour et suivante
  const todayDay = days.find((d) => d.date === today)!;
  const todayPlanned = todayDay.planned.filter(isSession);
  const nextDay = days.find((d) => d.date > today && d.planned.some(isSession));
  const nextSession = nextDay?.planned.find(isSession);

  // Semaine en pastilles. Plus rien à faire cette semaine et une semaine validée juste après
  // (validation le week-end, par exemple) : on montre directement la semaine à venir.
  const nothingLeftThisWeek = !days.slice(0, 7).some((d) => d.date >= today && (d.planned.some(isSession) || proposedByDate.has(d.date)));
  const upcoming = nothingLeftThisWeek && days.slice(7).some((d) => d.planned.some(isSession));
  const week = days.slice(upcoming ? 7 : 0, upcoming ? 14 : 7).map((d, i) => {
    const doneSec = d.done.reduce((a, x) => a + (x.moving_time ?? 0), 0);
    const planSec = d.planned.filter(isSession).reduce((a, e) => a + (e.moving_time ?? 0), 0);
    const proposed = (proposedByDate.get(d.date) ?? []).filter((w) => !w.external_id);
    const state = doneSec ? "done" : d.planned.some(isSession) ? (d.date < today ? "missed" : "planned") : proposed.length ? "proposed" : "rest";
    const min = Math.round((doneSec || planSec || proposed.reduce((a, w) => a + w.duration_minutes * 60, 0)) / 60);
    return { date: d.date, letter: WEEKDAY[i], state, min, today: d.date === today, planned: d.planned.filter(isSession).length, done: d.done.length };
  });
  const { sessions: weekPlanned, done: weekDone, days: weekDays } = countSessions(week);

  const tsb = latest ? Math.round((latest.ctl ?? 0) - (latest.atl ?? 0)) : null;
  const lastCoach = [...history].reverse().find((m) => m.role === "assistant")?.content;
  const bubble = lastCoach
    ? teaser(lastCoach)
    : `Salut${profile.firstName ? ` ${profile.firstName}` : ""} ! ${icu ? "Demande-moi ta semaine à venir, je pars de ce que tu fais déjà." : "Demande-moi ta première semaine, je pars de ce que tu m'as dit sur toi."}`;
  const celebrate = justAccepted != null && !draft;

  return (
    <div className="flex min-h-full flex-col">
      <AppHeader />
      <main className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-[minmax(0,1fr)] content-start gap-5 px-4 py-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-6">
        <section className="space-y-5 lg:col-start-1 lg:row-start-1">
          <p className="text-sm font-semibold text-muted first-letter:uppercase">
            {new Date(`${today}T12:00:00Z`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}
          </p>

          {/* Ressenti en tête de page dès que la séance arrive (synchro de la montre ou séance cochée), même si une proposition attend. */}
          {toRate && (
            <div id="ressenti" className="scroll-mt-20">
              <SessionFeedbackCard activityId={String(toRate.id)} date={toRate.start_date_local.slice(0, 10)} synced={!local}
                label={`${toRate.name ?? toRate.type} du ${dayLabel(toRate.start_date_local.slice(0, 10))}${toRate.moving_time ? `, ${fmtMin(toRate.moving_time)}` : ""}`} />
            </div>
          )}

          {daysToGoal != null && daysToGoal >= 0 && (
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-bark">Objectif</p>
              <div className="flex items-baseline justify-between gap-3">
                <h1 className="title-cd min-w-0 truncate text-[2.6rem]">{profile.goalName ?? "Mon objectif"}</h1>
                <span className="title-cd shrink-0 text-[2.6rem] text-rust">J-{daysToGoal}</span>
              </div>
              <div className="mt-2 h-1.5 rounded-full bg-line" role="progressbar" aria-valuemin={1} aria-valuemax={totalWeeks} aria-valuenow={currentWeek} aria-label="Avancement vers l'objectif">
                <div className="h-full rounded-full bg-rust" style={{ width: `${Math.round((currentWeek / totalWeeks) * 100)}%` }} />
              </div>
              <p className="mt-1.5 text-xs text-muted">Semaine {currentWeek} sur {totalWeeks}{profile.goalDate ? `, jour J le ${new Date(`${profile.goalDate}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" })}` : ""}.</p>
            </div>
          )}

          <Link href="/app/coach" className="flex items-end gap-2.5 lg:hidden">
            <span className={celebrate ? "hop inline-flex" : "inline-flex"}><CoachAvatar size={52} /></span>
            <span className="rounded-[18px] rounded-bl-[4px] border border-line bg-white px-3.5 py-3 text-sm leading-snug">
              {celebrate ? `Bravo, c'est validé : ${justAccepted} séance${justAccepted! > 1 ? "s" : ""} ${local ? "dans ton plan" : "en route vers ta montre"}.` : bubble}
            </span>
          </Link>
          <Link href="/app/coach" className="flex h-12 items-center justify-between rounded-full border border-line bg-white pr-1.5 pl-4 text-sm text-muted lg:hidden">
            Écris à ton coach...
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-rust text-white" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
            </span>
          </Link>

          {!conn ? (
            !draft && profile.equipment?.watch === "montre" && (lastAccepted ? (
              <IntervalsPitchCard watch="montre" oauthReady={oauthReady()} />
            ) : (
              <div className="card">
                <p className="font-semibold">Ta montre n&apos;est pas encore reliée</p>
                <p className="mt-1 text-sm text-ink/75">Pas d&apos;urgence : demande d&apos;abord ta première semaine au coach. On reliera ta montre au moment d&apos;y envoyer tes séances, sans quitter GritGrove.</p>
                <ConnectDialog label="La relier maintenant" className="btn-ghost mt-3" watch={profile.equipment?.watch ?? "montre"} oauthReady={oauthReady()} />
              </div>
            ))
          ) : icuError === "expired" || conn.status === "expired" ? (
            <div className="card border-rust/30 bg-cream">
              <p className="font-semibold text-bark">Connexion intervals.icu expirée</p>
              <p className="mt-1 text-sm text-ink/75">Sans elle, je ne vois pas tes séances et je ne peux rien envoyer sur ta montre.</p>
              <ConnectDialog label="Reconnecter" className="btn-primary mt-3" watch={profile.equipment?.watch ?? "montre"} oauthReady={oauthReady()} startStep={2} />
            </div>
          ) : icuError ? (
            <p className="card text-sm text-ink/70">intervals.icu ne répond pas pour le moment. Ton carnet s&apos;affichera dès son retour.</p>
          ) : null}

          {hasPlan && (
            <div className="space-y-3.5 rounded-[22px] bg-night p-5 text-white">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-peach px-2.5 py-1 text-[11px] font-bold tracking-[0.06em] text-night">AUJOURD&apos;HUI</span>
                {todayPlanned[0]?.type && <span className="text-xs text-white/65">{SPORT_LABEL[todayPlanned[0].type] ?? todayPlanned[0].type}</span>}
              </div>
              {todayDay.done.length > 0 ? (
                <>
                  <p className="title-cd text-[2.1rem]">Séance faite</p>
                  {todayDay.done.map((a) => (
                    <p key={a.id} className="text-sm text-white/80">{a.name ?? a.type}, {fmtMin(a.moving_time)}{a.distance ? `, ${(a.distance / 1000).toFixed(1)} km` : ""}</p>
                  ))}
                  <p className="text-sm text-white/65">Bien joué.{toRate && todayDay.done.some((a) => String(a.id) === String(toRate.id)) ? " Dis-moi en haut de la page comment tu l'as ressentie." : ""}</p>
                  {local && todayPlanned.map((e) => typeof e.local_id === "string" && (
                    <LocalDoneButton key={e.id} id={e.local_id} done className="text-xs text-white/55 underline" />
                  ))}
                </>
              ) : todayPlanned.length > 0 ? (
                todayPlanned.map((e) => (
                  <div key={e.id} className="space-y-3.5">
                    <p className="title-cd text-[2.1rem]">{e.name ?? e.type}</p>
                    <div className="flex gap-6">
                      {e.moving_time ? <div><p className="title-cd text-2xl font-bold">{fmtMin(e.moving_time)}</p><p className="text-[11px] text-white/55">Durée</p></div> : null}
                      {e.category.startsWith("RACE") && <div><p className="title-cd text-2xl font-bold text-peach">Course</p><p className="text-[11px] text-white/55">C&apos;est le jour J</p></div>}
                    </div>
                    {e.description && (
                      <details className="group">
                        <summary className="btn-primary w-full cursor-pointer list-none">Voir le détail</summary>
                        <pre className="mt-3 whitespace-pre-wrap rounded-xl bg-white/10 p-3 font-sans text-xs leading-relaxed text-white/85">{sessionText(e)}</pre>
                      </details>
                    )}
                    {local && typeof e.local_id === "string" && <LocalDoneButton id={e.local_id} />}
                    {e.category === "WORKOUT" && (
                      <CantDoLink name={e.name ?? e.type ?? "du jour"} day={dayLabel(today)} className="text-sm text-white/70 underline-offset-2 hover:underline"
                        chipClassName="rounded-full border border-white/25 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/10" />
                    )}
                    {e.category === "WORKOUT" && (
                      <AskButton label="Changer cette séance avec le coach" className="w-full rounded-full border border-white/25 py-3 text-sm font-semibold text-white hover:bg-white/10"
                        text={`Je voudrais modifier la séance « ${e.name ?? e.type} » d'aujourd'hui : `} />
                    )}
                  </div>
                ))
              ) : (
                <>
                  {hasRegularSession(profile, today) ? (
                    <>
                      <p className="title-cd text-[2.1rem]">Ta séance régulière</p>
                      <p className="text-sm text-white/70">Celle que tu as déclarée : {profile.equipment?.clubSessions}.</p>
                    </>
                  ) : (
                    <>
                      <p className="title-cd text-[2.1rem]">Repos</p>
                      <p className="text-sm text-white/70">Récupérer fait partie de l&apos;entraînement.</p>
                    </>
                  )}
                  {nextSession && nextDay && (
                    <p className="text-sm text-white/70">Prochaine séance : <span className="font-semibold text-white">{dayLabel(nextDay.date)}</span>, {nextSession.name ?? nextSession.type}{nextSession.moving_time ? ` (${fmtMin(nextSession.moving_time)})` : ""}.</p>
                  )}
                </>
              )}
            </div>
          )}

          {showTest && (
            <Link href={`/app/zones?sport=${zoneTest!.sport}`} className="block rounded-[22px] border-2 border-rust bg-cream p-5">
              <div className="flex items-center justify-between gap-3">
                <span className="rounded-full bg-rust px-2.5 py-1 text-[11px] font-bold tracking-[0.06em] text-white">TEST DE ZONES</span>
                <span className="title-cd text-3xl text-rust">{daysToTest === 0 ? "Aujourd'hui" : `J-${daysToTest}`}</span>
              </div>
              <p className="title-cd mt-2 text-[2rem]">{PROTOCOL[zoneTest!.sport as ZoneSport]?.title ?? "Test de zones"}, {SPORT_TITLE[zoneTest!.sport as ZoneSport]?.toLowerCase()}</p>
              <p className="mt-1 text-sm text-ink/80 first-letter:uppercase">
                {new Date(`${zoneTest!.plannedDate}T12:00:00Z`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}. Ce test fixe tes zones : ensuite, chaque séance tombe juste. Un effort dur mais court, à préparer comme une petite course.
              </p>
              <p className="mt-3 text-sm font-semibold text-rust-dark">Voir le protocole et comment s&apos;y préparer</p>
            </Link>
          )}

          {showSurvey && <SurveyCard />}
          {draft && (
            <div id="proposition" className="scroll-mt-20">
              <ProposalCard summary={draft.summary} workouts={draft.workouts} removals={draft.removals} connected={Boolean(icu) && !icuError} local={!conn}
                watch={profile.equipment?.watch ?? "montre"} oauthReady={oauthReady()} firstWeek={!lastAccepted} />
            </div>
          )}

          {hasPlan && (
            <div className="card">
              <h2 className="title-cd text-2xl">{upcoming ? "Ta semaine à venir" : "Ta semaine"}</h2>
              <ul className="mt-3 grid grid-cols-7 gap-1 text-center">
                {week.map((d) => {
                  const cls = d.state === "done" ? "bg-rust text-white"
                    : d.state === "planned" ? "bg-cream text-bark"
                      : d.state === "proposed" ? "border-[1.5px] border-dashed border-rust text-rust-dark"
                        : d.state === "missed" ? "bg-line text-muted line-through"
                          : "border-[1.5px] border-dashed border-line text-muted/60";
                  return (
                    <li key={d.date} className="flex flex-col items-center gap-1.5">
                      <span className={`text-[11px] font-semibold ${d.today ? "text-rust-dark" : "text-muted"}`}>{d.letter}</span>
                      <span className={`flex h-10 w-10 items-center justify-center rounded-full text-xs font-bold ${cls} ${d.today ? "ring-2 ring-night ring-offset-2" : ""}`}
                        title={d.state === "rest" ? "Repos" : `${d.min} min`}>
                        {d.state === "rest" ? "·" : d.state === "done" ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-label="Faite"><path d="M5 12l5 5 9-10" /></svg> : d.min || "·"}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-3 text-sm text-muted">
                {upcoming ? upcomingSentence(weekPlanned, weekDays, dayLabel(week.find((d) => d.state === "planned")?.date ?? days[7].date))
                  : weekPlanned ? `${weekPlanned} séance${weekPlanned > 1 ? "s" : ""} prévue${weekPlanned > 1 ? "s" : ""} cette semaine, ${weekDone ? `${weekDone} faite${weekDone > 1 ? "s" : ""}` : "aucune faite pour l'instant"}.` : weekDone ? `${weekDone} séance${weekDone > 1 ? "s" : ""} faite${weekDone > 1 ? "s" : ""} cette semaine.` : "Ta semaine apparaîtra ici dès que tu auras validé la proposition du coach."}
              </p>
              {!upcoming && !weekPlanned && !weekDone && !draft && (
                <AskButton label="Propose-moi ma semaine à venir" text="Propose-moi ma semaine à venir." className="btn-primary mt-3" send />
              )}
            </div>
          )}

          {latest && tsb != null && (
            <div className="card space-y-2.5">
              <h2 className="title-cd text-2xl">Ta forme</h2>
              <p className="font-semibold">{formeVerdict(tsb)}</p>
              <div className="relative h-2.5 rounded-full bg-[linear-gradient(90deg,#8C2E13,#C65E33_40%,#F2A16D_70%,#FDECDA)]">
                <span className="absolute -top-[5px] h-5 w-5 -translate-x-1/2 rounded-full border-[3px] border-night bg-white"
                  style={{ left: `${Math.min(96, Math.max(4, ((tsb + 40) / 65) * 100))}%` }} />
              </div>
              <div className="flex justify-between text-[11px] text-muted"><span>Fatigué</span><span>En charge</span><span>Reposé</span></div>
              <details className="text-sm">
                <summary className="cursor-pointer font-semibold text-rust-dark">Voir les chiffres</summary>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  <div className="rounded-xl border border-line p-2.5"><p className="title-cd text-3xl">{Math.round(latest.ctl!)}</p><p className="text-xs font-semibold">Condition</p></div>
                  <div className="rounded-xl border border-line p-2.5"><p className="title-cd text-3xl">{Math.round(latest.atl ?? 0)}</p><p className="text-xs font-semibold">Fatigue</p></div>
                  <div className="rounded-xl border border-line p-2.5"><p className="title-cd text-3xl text-rust-dark">{tsb}</p><p className="text-xs font-semibold">Fraîcheur</p></div>
                </div>
                <div className="mt-3 space-y-2 text-ink/80">
                  <p><span className="font-semibold text-ink">Condition</span> : ce que ton corps a encaissé en moyenne sur les six dernières semaines. Elle monte doucement quand tu t&apos;entraînes régulièrement. C&apos;est ton niveau de fond, plus il est haut, plus tu es endurant.</p>
                  <p><span className="font-semibold text-ink">Fatigue</span> : ce que tu as encaissé sur la dernière semaine. Elle monte vite après une grosse semaine et redescend vite quand tu lèves le pied.</p>
                  <p><span className="font-semibold text-ink">Fraîcheur</span> : la différence entre les deux. Un peu en dessous de zéro, c&apos;est normal en période d&apos;entraînement : tu travailles. Très en dessous (vers -30), tu en fais trop. Au-dessus de zéro, tu es reposé, c&apos;est ce qu&apos;on cherche le jour d&apos;une course.</p>
                  <p className="text-muted">Ces chiffres sont calculés par intervals.icu à partir de tes séances. Ils n&apos;ont pas d&apos;unité : on les compare surtout à eux-mêmes d&apos;une semaine à l&apos;autre.</p>
                </div>
              </details>
            </div>
          )}

          {!showTest && (
            <Link href="/app/zones" className="card flex items-center justify-between gap-3">
              <span>
                <span className="title-cd block text-2xl">Mes zones</span>
                <span className="text-sm text-muted">{zonesReady ? "Tes repères de fréquence cardiaque et d'allure, à garder sous la main." : feelOnly(profile.sport, profile.equipment?.watch) ? "Tes repères d'effort au ressenti, sans montre ni chiffres." : "Comprendre les zones d'effort et comment on s'en sert pour progresser."}</span>
              </span>
              <span aria-hidden="true" className="flex h-9 shrink-0 items-end gap-1">
                {["#FDECDA", "#F2A16D", "#C65E33", "#8C2E13", "#1C1410"].map((c, i) => <span key={c} className="w-2.5 rounded-sm border border-line" style={{ background: c, height: `${40 + i * 15}%` }} />)}
              </span>
            </Link>
          )}
        </section>

        <section id="coach" className="hidden lg:sticky lg:block lg:top-4 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:h-[calc(100vh-7rem)]">
          <Chat
            initial={history.map((m) => ({ role: m.role as "user" | "assistant", content: m.content }))}
            firstName={profile.firstName}
            connected={Boolean(icu) && !icuError}
            hasPlan={events.some((e) => e.external_id?.startsWith(EXTERNAL_PREFIX))}
            hasDraft={Boolean(draft)}
            hasDone={acts.length > 0 || Boolean(icuError)}
            beginner={profile.experience === "debutant"}
            noWatch={profile.equipment?.watch !== undefined && profile.equipment.watch !== "montre"}
          />
        </section>

        {/* Rien de prévu ni proposé : pas de liste de « Repos », le coach est juste à côté. */}
        {!(days.some((d) => d.planned.length || d.done.length) || proposedByDate.size > 0) ? (
          null
        ) : (
        <section id="plan" className="hidden space-y-5 lg:col-start-1 lg:row-start-2 lg:block">
          <PlanView today={today} days={days} regularity={regularity} showRegularity={showRegularity} pastWithPlan={pastWithPlan}
            regularityPct={regularityPct} proposedByDate={proposedByDate}  local={local} isRegularDay={(d) => hasRegularSession(profile, d)} />
        </section>
        )}
      </main>
    </div>
  );
}
