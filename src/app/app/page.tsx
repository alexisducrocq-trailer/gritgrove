import Link from "next/link";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { ConnectDialog } from "@/components/connect-dialog";
import { IntervalsAuthError, IntervalsClient, EXTERNAL_PREFIX, oauthReady, type IcuActivity, type IcuEvent, type IcuWellness } from "@/lib/intervals";
import { getHistory } from "@/lib/coach/engine";
import { todayParis } from "@/lib/coach/context";
import { AppHeader } from "./nav";
import { Chat } from "./chat";
import { ProposalCard } from "./proposal";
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
import { PROTOCOL, SPORT_TITLE, type ZoneSport } from "@/lib/zones";

export const metadata = { title: "Mon coach" };

type Day = { date: string; planned: IcuEvent[]; done: IcuActivity[] };

function mondayOf(dateStr: string) {
  const d = new Date(`${dateStr}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}
function addDays(dateStr: string, n: number) {
  const d = new Date(`${dateStr}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function fmtMin(sec?: number) {
  if (!sec) return "";
  const m = Math.round(sec / 60);
  return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : `${m} min`;
}
const WEEKDAY = ["L", "M", "M", "J", "V", "S", "D"];
const isSession = (e: IcuEvent) => e.category === "WORKOUT" || e.category.startsWith("RACE");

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

function dayLabel(dateStr: string) {
  return new Date(`${dateStr}T12:00:00Z`).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

export default async function AppPage() {
  const user = await requireUser();
  const [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.userId, user.id));
  if (!profile?.onboardedAt) redirect("/onboarding");

  const today = todayParis();
  const start = mondayOf(today);
  const end = addDays(start, 13);
  const histStart = addDays(start, -35); // 5 semaines passées pour la barre de régularité
  const icu = await IntervalsClient.forUser(user.id);
  const [conn] = await db.select().from(schema.intervalsConnections).where(eq(schema.intervalsConnections.userId, user.id));

  let events: IcuEvent[] = [], acts: IcuActivity[] = [], well: IcuWellness[] = [];
  let icuError: string | null = null;
  if (icu) {
    try {
      [events, acts, well] = await Promise.all([
        icu.events(histStart, end),
        icu.activities(histStart, today),
        icu.wellness(addDays(today, -7), today),
      ]);
    } catch (e) {
      icuError = e instanceof IntervalsAuthError ? "expired" : "down";
    }
  }

  const days: Day[] = Array.from({ length: 14 }, (_, i) => {
    const date = addDays(start, i);
    return {
      date,
      planned: events.filter((e) => e.start_date_local.startsWith(date)),
      done: acts.filter((a) => a.start_date_local.startsWith(date)),
    };
  });
  const latest = [...well].reverse().find((w) => w.ctl != null);

  // Régularité : part du temps prévu réellement fait, semaine par semaine
  const regularity = Array.from({ length: 6 }, (_, i) => {
    const ws = addDays(histStart, i * 7), we = addDays(ws, 6);
    const inWeek = (d: string) => d.slice(0, 10) >= ws && d.slice(0, 10) <= we;
    const planned = events.filter((e) => e.category === "WORKOUT" && inWeek(e.start_date_local));
    const plannedSec = planned.reduce((a, e) => a + (e.moving_time ?? 0), 0);
    const doneSec = acts.filter((a) => inWeek(a.start_date_local)).reduce((a, x) => a + (x.moving_time ?? 0), 0);
    const pairedCount = planned.filter((e) => e.paired_activity_id).length;
    return { ws, current: i === 5, plannedSec, doneSec, plannedCount: planned.length, pairedCount, ratio: plannedSec ? Math.min(1, doneSec / plannedSec) : null };
  });
  const showRegularity = regularity.some((w) => w.plannedSec || w.doneSec);

  // Ressenti : la séance la plus récente des 3 derniers jours sans réponse
  const recentActs = acts.filter((a) => a.start_date_local.slice(0, 10) >= addDays(today, -3)).sort((a, b) => b.start_date_local.localeCompare(a.start_date_local));
  const answered = recentActs.length
    ? new Set((await db.select({ id: schema.sessionFeedback.activityId }).from(schema.sessionFeedback)
        .where(and(eq(schema.sessionFeedback.userId, user.id), inArray(schema.sessionFeedback.activityId, recentActs.map((a) => String(a.id)))))).map((r) => r.id))
    : new Set<string>();
  const toRate = recentActs.find((a) => !answered.has(String(a.id)));
  const daysToGoal = profile.goalDate ? Math.round((Date.parse(profile.goalDate) - Date.parse(today)) / 86400_000) : null;
  const history = await getHistory(user.id);
  const draft = await getDraft(user.id);
  // Un seul encart à la fois : le questionnaire attend qu'il n'y ait ni proposition ni ressenti à noter.
  const showSurvey = !draft && !toRate && await shouldShowSurvey(user.id, user.createdAt);
  const [lastAccepted] = await db.select({ at: schema.planProposals.acceptedAt, n: schema.planProposals.workouts })
    .from(schema.planProposals)
    .where(and(eq(schema.planProposals.userId, user.id), eq(schema.planProposals.status, "accepted")))
    .orderBy(desc(schema.planProposals.acceptedAt)).limit(1);
  const justAccepted = lastAccepted?.at && Date.now() - lastAccepted.at.getTime() < 10 * 60_000 ? lastAccepted.n.length : null;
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

  // Semaine en pastilles
  const week = days.slice(0, 7).map((d, i) => {
    const doneSec = d.done.reduce((a, x) => a + (x.moving_time ?? 0), 0);
    const planSec = d.planned.filter(isSession).reduce((a, e) => a + (e.moving_time ?? 0), 0);
    const proposed = (proposedByDate.get(d.date) ?? []).filter((w) => !w.external_id);
    const state = doneSec ? "done" : d.planned.some(isSession) ? (d.date < today ? "missed" : "planned") : proposed.length ? "proposed" : "rest";
    const min = Math.round((doneSec || planSec || proposed.reduce((a, w) => a + w.duration_minutes * 60, 0)) / 60);
    return { date: d.date, letter: WEEKDAY[i], state, min, today: d.date === today };
  });
  const weekPlanned = week.filter((d) => d.state !== "rest" && d.state !== "proposed").length;
  const weekDone = week.filter((d) => d.state === "done").length;

  // Régularité résumée : moyenne des semaines passées qui avaient un plan
  const pastWithPlan = regularity.filter((w) => !w.current && w.ratio != null);
  const regularityPct = pastWithPlan.length ? Math.round((pastWithPlan.reduce((a, w) => a + (w.ratio ?? 0), 0) / pastWithPlan.length) * 100) : null;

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

          <a href="#coach" className="flex items-end gap-2.5">
            <span className={celebrate ? "hop inline-flex" : "inline-flex"}><CoachAvatar size={52} /></span>
            <span className="rounded-[18px] rounded-bl-[4px] border border-line bg-white px-3.5 py-3 text-sm leading-snug">
              {celebrate ? `Bravo, c'est validé : ${justAccepted} séance${justAccepted! > 1 ? "s" : ""} en route vers ta montre.` : bubble}
            </span>
          </a>

          {!conn ? (
            !draft && (
              <div className="card">
                <p className="font-semibold">Ta montre n&apos;est pas encore reliée</p>
                <p className="mt-1 text-sm text-ink/75">Pas d&apos;urgence : demande d&apos;abord ta première semaine au coach. On reliera ta montre au moment d&apos;y envoyer tes séances, sans quitter GritGrove.</p>
                <ConnectDialog label="La relier maintenant" className="btn-ghost mt-3" watch={profile.equipment?.watch ?? "montre"} oauthReady={oauthReady()} />
              </div>
            )
          ) : icuError === "expired" || conn.status === "expired" ? (
            <div className="card border-rust/30 bg-cream">
              <p className="font-semibold text-bark">Connexion intervals.icu expirée</p>
              <p className="mt-1 text-sm text-ink/75">Sans elle, je ne vois pas tes séances et je ne peux rien envoyer sur ta montre.</p>
              <ConnectDialog label="Reconnecter" className="btn-primary mt-3" watch={profile.equipment?.watch ?? "montre"} oauthReady={oauthReady()} startStep={2} />
            </div>
          ) : icuError ? (
            <p className="card text-sm text-ink/70">intervals.icu ne répond pas pour le moment. Ton carnet s&apos;affichera dès son retour.</p>
          ) : null}

          {icu && !icuError && (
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
                  <p className="text-sm text-white/65">Bien joué. Dis-moi plus bas comment tu l&apos;as ressentie.</p>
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
                        <pre className="mt-3 whitespace-pre-wrap rounded-xl bg-white/10 p-3 font-sans text-xs leading-relaxed text-white/85">{e.description}</pre>
                      </details>
                    )}
                    {e.category === "WORKOUT" && (
                      <AskButton label="Changer cette séance avec le coach" className="w-full rounded-full border border-white/25 py-3 text-sm font-semibold text-white hover:bg-white/10"
                        text={`Je voudrais modifier la séance « ${e.name ?? e.type} » d'aujourd'hui : `} />
                    )}
                  </div>
                ))
              ) : (
                <>
                  <p className="title-cd text-[2.1rem]">Repos</p>
                  <p className="text-sm text-white/70">Récupérer fait partie de l&apos;entraînement.</p>
                  {nextSession && nextDay && (
                    <p className="text-sm text-white/70">Prochaine séance : <span className="font-semibold capitalize text-white">{dayLabel(nextDay.date)}</span>, {nextSession.name ?? nextSession.type}{nextSession.moving_time ? ` (${fmtMin(nextSession.moving_time)})` : ""}.</p>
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

          {toRate && !draft && (
            <SessionFeedbackCard activityId={String(toRate.id)} date={toRate.start_date_local.slice(0, 10)}
              label={`${toRate.name ?? toRate.type} du ${dayLabel(toRate.start_date_local.slice(0, 10))}${toRate.moving_time ? `, ${fmtMin(toRate.moving_time)}` : ""}`} />
          )}
          {showSurvey && <SurveyCard />}
          {draft && (
            <ProposalCard summary={draft.summary} workouts={draft.workouts} removals={draft.removals} connected={Boolean(icu) && !icuError}
              watch={profile.equipment?.watch ?? "montre"} oauthReady={oauthReady()} />
          )}

          {icu && !icuError && (
            <div className="card">
              <h2 className="title-cd text-2xl">Ta semaine</h2>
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
                {weekPlanned ? `${weekPlanned} séance${weekPlanned > 1 ? "s" : ""} prévue${weekPlanned > 1 ? "s" : ""} cette semaine, ${weekDone ? `${weekDone} faite${weekDone > 1 ? "s" : ""}` : "aucune faite pour l'instant"}.` : weekDone ? `${weekDone} séance${weekDone > 1 ? "s" : ""} faite${weekDone > 1 ? "s" : ""} cette semaine.` : "Rien de prévu cette semaine. Demande au coach de te proposer tes séances."}
              </p>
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
                <span className="text-sm text-muted">{zonesReady ? "Tes repères de fréquence cardiaque et d'allure, à garder sous la main." : "Comprendre les zones d'effort et comment on s'en sert pour progresser."}</span>
              </span>
              <span aria-hidden="true" className="flex h-9 shrink-0 items-end gap-1">
                {["#FDECDA", "#F2A16D", "#C65E33", "#8C2E13", "#1C1410"].map((c, i) => <span key={c} className="w-2.5 rounded-sm border border-line" style={{ background: c, height: `${40 + i * 15}%` }} />)}
              </span>
            </Link>
          )}
        </section>

        <section id="coach" className="h-[75vh] scroll-mt-4 lg:sticky lg:top-4 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:h-[calc(100vh-7rem)]">
          <Chat
            initial={history.map((m) => ({ role: m.role as "user" | "assistant", content: m.content }))}
            firstName={profile.firstName}
            connected={Boolean(icu) && !icuError}
            hasPlan={events.some((e) => e.external_id?.startsWith(EXTERNAL_PREFIX))}
            hasDraft={Boolean(draft)}
            beginner={profile.experience === "debutant"}
          />
        </section>

        <section id="plan" className="scroll-mt-4 space-y-5 lg:col-start-1 lg:row-start-2">
          {showRegularity && (
            <div className="card">
              <h2 className="title-cd text-2xl">Ta régularité</h2>
              <div className="mt-2 flex items-end gap-4">
                {regularityPct != null && <p className="title-cd text-[2.6rem]">{regularityPct} %</p>}
                <div className="flex h-10 flex-1 items-end gap-1.5" aria-hidden="true">
                  {regularity.map((w) => {
                    const pct = w.ratio == null ? null : Math.round(w.ratio * 100);
                    const color = pct == null ? "bg-line" : pct >= 85 ? "bg-bark" : pct >= 50 ? "bg-rust" : "bg-peach";
                    return <div key={w.ws} className={`flex-1 rounded-[3px] ${color} ${w.current ? "opacity-50" : ""}`} style={{ height: `${Math.max(8, pct ?? 8)}%` }} />;
                  })}
                </div>
              </div>
              <p className="mt-1 text-xs text-muted">Part du temps prévu que tu as réellement fait, sur les {pastWithPlan.length || 5} dernières semaines. La barre pâle, c&apos;est la semaine en cours.</p>
              <details className="mt-2 text-sm">
                <summary className="cursor-pointer font-semibold text-rust-dark">Semaine par semaine</summary>
                <ul className="mt-2 space-y-1">
                  {regularity.map((w) => {
                    const pct = w.ratio == null ? null : Math.round(w.ratio * 100);
                    const verdict = pct == null ? (w.doneSec ? `${fmtMin(w.doneSec)} sans plan` : "Rien de prévu")
                      : w.current ? `${pct} %, en cours` : `${pct} %${w.plannedCount ? `, ${w.pairedCount} séance${w.pairedCount > 1 ? "s" : ""} sur ${w.plannedCount}` : ""}`;
                    return (
                      <li key={w.ws} className="flex justify-between gap-3">
                        <span className="text-muted">{w.current ? "Cette semaine" : `Sem. du ${new Date(`${w.ws}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" })}`}</span>
                        <span>{verdict}</span>
                      </li>
                    );
                  })}
                </ul>
              </details>
            </div>
          )}
          {[0, 1].map((w) => (
            <div key={w} className="card p-0">
              <h2 className="title-cd border-b border-line px-5 py-3.5 text-2xl">{w === 0 ? "Plan de la semaine" : "Semaine prochaine"}</h2>
              <ul className="divide-y divide-bark/5">
                {days.slice(w * 7, w * 7 + 7).map((d) => {
                  const isToday = d.date === today;
                  const past = d.date < today;
                  return (
                    <li key={d.date} className={`flex gap-3 px-5 py-2.5 text-sm ${isToday ? "bg-cream" : ""}`}>
                      <span className={`w-24 shrink-0 capitalize ${isToday ? "font-semibold text-rust-dark" : "text-ink/60"}`}>{dayLabel(d.date)}</span>
                      <div className="min-w-0 flex-1 space-y-1">
                        {d.done.map((a) => (
                          <p key={a.id} className="truncate">
                            <span className="mr-1.5 inline-block rounded bg-peach px-1.5 text-xs font-semibold text-bark">fait</span>
                            {a.name ?? a.type} <span className="text-ink/50">{fmtMin(a.moving_time)}{a.distance ? `, ${(a.distance / 1000).toFixed(1)} km` : ""}</span>
                          </p>
                        ))}
                        {d.planned.filter((e) => !(past && e.paired_activity_id)).map((e) => (
                          <details key={e.id} className="group">
                            <summary className={`cursor-pointer list-none truncate ${past ? "text-ink/40 line-through" : ""}`}>
                              {e.category === "WORKOUT" && (
                                <span className={`mr-1.5 inline-block rounded px-1.5 text-xs font-semibold ${e.external_id?.startsWith(EXTERNAL_PREFIX) ? "bg-bark text-white" : "bg-bark/10 text-bark"}`}>prévu</span>
                              )}
                              {e.category.startsWith("RACE") && <span className="mr-1.5 inline-block rounded bg-rust px-1.5 text-xs font-semibold text-white">course</span>}
                              {e.name ?? e.type} <span className="text-ink/50">{fmtMin(e.moving_time)}</span>
                            </summary>
                            {e.description && <pre className="mt-1 whitespace-pre-wrap rounded-lg bg-paper p-3 font-sans text-xs text-ink/80">{e.description}</pre>}
                            {!past && e.category === "WORKOUT" && (
                              <AskButton label="Demander une modification au coach" className="mt-1 text-xs font-medium text-rust-dark hover:underline"
                                text={`Je voudrais modifier la séance « ${e.name ?? e.type} » du ${dayLabel(d.date)} : `} />
                            )}
                          </details>
                        ))}
                        {(proposedByDate.get(d.date) ?? []).filter((w) => !w.external_id).map((w, j) => (
                          <p key={`p${j}`} className="truncate text-ink/70">
                            <span className="mr-1.5 inline-block rounded border border-dashed border-rust px-1.5 text-xs font-semibold text-rust-dark">proposé</span>
                            {w.name} <span className="text-ink/50">{fmtMin(w.duration_minutes * 60)}</span>
                          </p>
                        ))}
                        {!d.done.length && !d.planned.length && !proposedByDate.get(d.date)?.length && <p className="text-ink/30">Repos</p>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
