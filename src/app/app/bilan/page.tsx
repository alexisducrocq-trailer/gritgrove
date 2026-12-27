import Link from "next/link";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { IntervalsClient, type IcuActivity, type IcuEvent, type IcuWellness } from "@/lib/intervals";
import { localPlan } from "@/lib/local-plan";
import { todayParis } from "@/lib/coach/context";
import { zoneSportsFor, zoneState } from "@/lib/zone-tests";
import { SWIM_ZONES, goalDistanceText, swims } from "@/lib/triathlon";
import { PROFILE_SPORT, SPORT_TITLE, feelOnly, paceText } from "@/lib/zones";
import { addDays, buildWeeks, freshness, mondayOf, projectCtl, verdict, type BilanWeek } from "@/lib/bilan";
import { AskButton } from "../ask";
import { AppHeader } from "../nav";
import { PrintButton } from "../zones/print-button";

export const metadata = { title: "Mon bilan" };

const PAST = 8, AHEAD = 2;
const DAYS: [string, string][] = [["lun", "Lundi"], ["mar", "Mardi"], ["mer", "Mercredi"], ["jeu", "Jeudi"], ["ven", "Vendredi"], ["sam", "Samedi"], ["dim", "Dimanche"]];

const short = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", timeZone: "UTC" });
const long = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
function hours(sec: number) {
  if (!sec) return "0";
  const h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60);
  return h ? `${h} h ${String(m).padStart(2, "0")}` : `${m} min`;
}
const num = (v: number) => v.toLocaleString("fr-FR", { maximumFractionDigits: 0 });

/** Charge estimée d'une séance prévue sans charge renseignée : environ 50 points par heure facile. */
const plannedLoad = (e: IcuEvent) => e.icu_training_load ?? ((e.moving_time ?? 0) / 3600) * 50;

export default async function BilanPage() {
  const user = await requireUser();
  const [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.userId, user.id));
  if (!profile?.onboardedAt) redirect("/onboarding");
  const [conn] = await db.select().from(schema.intervalsConnections).where(eq(schema.intervalsConnections.userId, user.id));
  const icu = await IntervalsClient.forUser(user.id);

  const today = todayParis();
  const from = addDays(mondayOf(today), -PAST * 7);
  const to = addDays(mondayOf(today), (AHEAD + 1) * 7 - 1);

  let acts: IcuActivity[] = [], events: IcuEvent[] = [], well: IcuWellness[] = [];
  let failed = false, local = false;
  if (icu) {
    try {
      [acts, events, well] = await Promise.all([icu.activities(from, today), icu.events(from, to), icu.wellness(addDays(from, -1), today)]);
    } catch {
      failed = true;
    }
  } else if (!conn) {
    const lp = await localPlan(user.id, from, to);
    events = lp.events; acts = lp.acts; local = true;
  }

  // Condition jour par jour (l'identifiant d'une ligne wellness est sa date), puis projection sur les séances prévues.
  const ctlByDay = new Map(well.filter((w) => w.ctl != null).map((w) => [w.id.slice(0, 10), w.ctl!]));
  const lastWell = [...well].reverse().find((w) => w.ctl != null);
  const loadByDay = new Map<string, number>();
  for (const e of events) {
    const d = e.start_date_local.slice(0, 10);
    if (d > today && (e.category === "WORKOUT" || e.category.startsWith("RACE"))) loadByDay.set(d, (loadByDay.get(d) ?? 0) + plannedLoad(e));
  }
  const projection = lastWell ? projectCtl({ date: lastWell.id.slice(0, 10), ctl: lastWell.ctl! }, loadByDay, (AHEAD + 1) * 7 + 7) : new Map<string, number>();

  const weeks = buildWeeks({ today, past: PAST, ahead: AHEAD, events, acts, ctlByDay });
  const proj = weeks.map((w) => (w.current || w.future ? projection.get(addDays(w.ws, 6)) ?? null : null));
  const pastWeeks = weeks.filter((w) => !w.current && !w.future);
  const upcoming = events.filter((e) => (e.category === "WORKOUT" || e.category.startsWith("RACE")) && e.start_date_local.slice(0, 10) > today && e.start_date_local.slice(0, 10) <= addDays(today, 14)).length;
  const ctlNow = lastWell?.ctl ?? null;
  const ctl4w = ctlByDay.get(addDays(today, -28)) ?? ctlByDay.get(addDays(today, -27)) ?? null;
  const fresh = freshness(lastWell);
  const daysToGoal = profile.goalDate ? Math.round((Date.parse(profile.goalDate) - Date.parse(today)) / 86400_000) : null;
  const v = verdict({ pastWeeks, ctlNow, ctl4wAgo: ctl4w, upcoming, fresh });
  const { pct, planWeeks } = v;
  const facts = [
    pct != null && `Tu as fait ${pct} % du temps prévu sur ${planWeeks} semaine${planWeeks > 1 ? "s" : ""}`,
    ctlNow != null && `ta condition est à ${num(ctlNow)}`,
    upcoming ? `${upcoming} séance${upcoming > 1 ? "s sont prévues" : " est prévue"} d'ici le ${long(addDays(today, 14))}` : "aucune séance n'est prévue pour les deux prochaines semaines",
  ].filter(Boolean).join(", ");
  const summary = `${facts.charAt(0).toUpperCase()}${facts.slice(1)}.${daysToGoal != null && daysToGoal >= 0 ? ` ${profile.goalName ?? "Ton objectif"} dans ${daysToGoal} jour${daysToGoal > 1 ? "s" : ""}.` : ""}`;

  const kpis: { v: string; l: string; accent?: boolean }[] = [];
  if (ctlNow != null) kpis.push({ v: num(ctlNow), l: ctl4w != null ? `Condition, ${ctlNow - ctl4w >= 0 ? "+" : "-"}${num(Math.abs(ctlNow - ctl4w))} en 4 semaines` : "Condition (niveau de fond)" });
  if (fresh) kpis.push({ v: `${fresh.value > 0 ? "+" : ""}${fresh.value}`, l: `Fraîcheur : ${fresh.label.toLowerCase()}`, accent: fresh.tone === "warn" });
  kpis.push({ v: pct != null ? `${pct} %` : "–", l: pct != null ? `du temps prévu fait sur ${planWeeks} semaine${planWeeks > 1 ? "s" : ""}` : "Plan suivi : dès ta première semaine", accent: pct != null && pct < 50 });
  kpis.push({ v: String(upcoming), l: "séance" + (upcoming > 1 ? "s" : "") + " prévue" + (upcoming > 1 ? "s" : "") + " dans 14 jours", accent: upcoming === 0 });

  const sports = zoneSportsFor(profile.sport);
  const states = await Promise.all(sports.map(async (s) => ({ s, ...(await zoneState(user.id, s)) })));
  // Nageur : la course à pied n'apparaît que s'il a déjà des valeurs ou un test prévu.
  const zones = profile.sport === "natation" ? states.filter((z) => z.current || z.planned) : states;
  const byFeel = feelOnly(profile.sport, profile.equipment?.watch);
  const noData = !local && (!icu || failed);

  return (
    <div className="flex min-h-full flex-col">
      <div className="contents print:hidden"><AppHeader /></div>
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-5 print:max-w-none print:p-0">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link href="/app/progres" className="text-sm font-semibold text-rust-dark">‹ Progrès</Link>
          <PrintButton />
        </div>

        <article className="overflow-hidden rounded-[22px] border border-line bg-white print:rounded-none print:border-0">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 bg-night px-5 py-3 text-sm text-white sm:px-8">
            <span className="title-cd text-lg tracking-wide text-peach">Mon bilan · {PROFILE_SPORT[profile.sport] ?? "Endurance"}</span>
            <span className="text-white/70">{profile.firstName ? `${profile.firstName} · ` : ""}état au {long(today)}{icu && !failed ? " · source intervals.icu" : ""}</span>
          </div>

          <header className="px-5 pt-6 pb-2 sm:px-8">
            <h1 className="title-cd max-w-[22ch] text-[2.4rem] sm:text-5xl">{noData ? "Ton bilan se remplira avec tes séances" : v.title}</h1>
            <p className="mt-3 max-w-[68ch] text-ink/75">
              {noData
                ? failed ? "intervals.icu ne répond pas pour le moment. Ton bilan s'affichera dès son retour." : "Relie ta montre via intervals.icu, ou coche tes séances dans l'onglet Plan : le bilan suit ensuite ta régularité et ta condition semaine après semaine."
                : summary}
            </p>

            {!noData && (
              <div className="mt-6 grid grid-cols-2 border-t-[3px] border-ink sm:grid-cols-4">
                {kpis.map((k) => (
                  <div key={k.l} className="py-3.5 pr-4">
                    <p className={`title-cd text-[2.6rem] ${k.accent ? "text-rust" : ""}`}>{k.v}</p>
                    <p className="mt-1 text-[13px] leading-snug text-muted">{k.l}</p>
                  </div>
                ))}
              </div>
            )}
          </header>

          {!noData && (
            <>
              <Section title="Temps prévu et temps fait">
                <Responsive render={(s) => <VolumeChart weeks={weeks} size={s} />} />
                <Legend items={[["bg-line", "Prévu"], ["bg-rust", "Fait"]]} />
              </Section>

              {ctlByDay.size > 1 && (
                <Section title="Ta condition">
                  <p className="-mt-2 mb-3 max-w-[68ch] text-sm text-muted">Ton niveau de fond, calculé par intervals.icu sur tes six dernières semaines d&apos;entraînement. Il monte quand tu t&apos;entraînes régulièrement, et redescend doucement au repos.</p>
                  <Responsive render={(s) => <ConditionChart weeks={weeks} proj={proj} size={s} />} />
                  <Legend items={[["bg-rust h-[3px]", "Condition réelle"], ["border-t-2 border-dashed border-rust h-0", "Projection si tu fais les séances prévues"]]} />
                </Section>
              )}

              <Section title="Le point du coach">
                <div className="grid gap-6 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
                  <p className="title-cd border-l-[6px] border-rust pl-4 text-[1.4rem] leading-[1.1] sm:text-[1.7rem]">{v.lead}</p>
                  <ol className="list-decimal space-y-2.5 pl-5 text-[15px]">
                    {v.points.map((p) => <li key={p}>{p}</li>)}
                  </ol>
                </div>
                <div className="mt-5 print:hidden">
                  <AskButton text={v.ask} send label="Demander l'analyse détaillée au coach" className="btn-primary px-5 py-2.5 text-sm" />
                </div>
              </Section>

              <Section title="Semaine par semaine">
                <WeekTable weeks={weeks} />
                <p className="mt-2 text-xs text-muted">Plan suivi : part du temps prévu réellement faite. Les semaines sans séance prévue n&apos;en ont pas.</p>
              </Section>
            </>
          )}

          <Section title={byFeel ? "Tes repères d'effort" : "Tes zones"}>
            <div className="grid gap-4 sm:grid-cols-2">
              {zones.map(({ s, current, planned }) => {
                const vals: [string, string][] = [];
                if (current?.lthr) vals.push(["FC seuil", `${current.lthr} bpm`]);
                if (s === "course" && current?.thresholdPaceSec) vals.push(["Allure seuil", paceText(current.thresholdPaceSec)]);
                if (s === "velo" && current?.ftp) vals.push(["FTP", `${current.ftp} W`]);
                if (current?.maxHr) vals.push(["FC max", `${current.maxHr} bpm`]);
                return (
                  <div key={s} className="rounded-2xl bg-paper p-4">
                    <h3 className="font-semibold">{SPORT_TITLE[s]}</h3>
                    {vals.length ? (
                      <dl className="mt-2 grid grid-cols-2 gap-2">
                        {vals.map(([l, x]) => <div key={l}><dt className="text-xs text-muted">{l}</dt><dd className="title-cd text-2xl">{x}</dd></div>)}
                      </dl>
                    ) : (
                      <p className="mt-1 text-sm text-ink/75">{planned?.plannedDate ? `Test de zones prévu le ${long(planned.plannedDate)}. Tes repères chiffrés arriveront juste après.` : "Pas encore de valeur mesurée : on s'entraîne au ressenti (pouvoir parler en phrases complètes pendant les séances faciles)."}</p>
                    )}
                  </div>
                );
              })}
              {swims(profile.sport) && (
                <div className="rounded-2xl bg-paper p-4">
                  <h3 className="font-semibold">Natation</h3>
                  <p className="mt-1 text-sm text-ink/75">Au ressenti, sur une échelle de 10 : {SWIM_ZONES.map((z) => `${z.name.toLowerCase()} ${z.rpe}`).join(", ")}.</p>
                </div>
              )}
            </div>
            <Link href="/app/zones" className="btn-ghost mt-4 print:hidden">Voir mes zones en détail</Link>
          </Section>

          <Section title="Ton cadre">
            <div className="grid gap-8 md:grid-cols-2">
              <div>
                {profile.goalName || profile.goalDate ? (
                  <>
                    {daysToGoal != null && daysToGoal >= 0 && <span className="mb-2 inline-block rounded-full bg-rust px-3 py-0.5 text-[13px] font-semibold text-white">J-{daysToGoal}</span>}
                    <h3 className="title-cd text-2xl">{profile.goalName ?? "Ton objectif"}</h3>
                    <p className="mt-1 text-sm text-ink/75">
                      {[profile.goalDate && `le ${long(profile.goalDate)}`, goalDistanceText(profile, num), profile.goalElevationM && `${num(profile.goalElevationM)} m de D+`, profile.goalTarget && `visée : ${profile.goalTarget}`].filter(Boolean).join(", ")}
                    </p>
                  </>
                ) : (
                  <>
                    <h3 className="title-cd text-2xl">M&apos;entraîner régulièrement et progresser</h3>
                    <p className="mt-1 text-sm text-ink/75">Pas de course datée : le coach construit une progression continue.</p>
                  </>
                )}
                <h3 className="mt-5 font-semibold">Les règles de ton coach</h3>
                <ul className="mt-2 space-y-2 text-sm text-ink/80">
                  <li><span className="font-semibold text-ink">Deux séances dures par semaine au plus.</span> Tout le reste se fait à un rythme où tu peux parler.</li>
                  <li><span className="font-semibold text-ink">Trois semaines de charge, une allégée.</span> La condition monte d&apos;environ 3 points par semaine, jamais plus de 5.</li>
                  <li><span className="font-semibold text-ink">Tes disponibilités sont respectées.</span> Le coach propose, tu valides : rien ne part sur ta montre sans toi.</li>
                  <li><span className="font-semibold text-ink">Une séance sautée ne se rattrape pas.</span> On regarde d&apos;abord si c&apos;est un accident ou un signe de fatigue.</li>
                </ul>
              </div>
              <div>
                <h3 className="font-semibold">Ta semaine type</h3>
                <p className="text-xs text-muted">Tes disponibilités déclarées, modifiables dans ton profil</p>
                <dl className="mt-2 grid grid-cols-[7em_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-sm">
                  {DAYS.map(([k, label]) => {
                    const min = profile.availability?.days?.[k] ?? 0;
                    return (
                      <div key={k} className="contents">
                        <dt className="font-semibold">{label}</dt>
                        <dd className="text-ink/75">{min ? `${hours(min * 60)} disponible${profile.availability?.longDay === k ? ", sortie longue" : ""}` : "Repos"}</dd>
                      </div>
                    );
                  })}
                </dl>
                {profile.equipment?.clubSessions && <p className="mt-3 text-sm text-ink/75"><span className="font-semibold text-ink">Séances régulières : </span>{profile.equipment.clubSessions}</p>}
                <Link href="/onboarding" className="mt-3 inline-block text-sm font-semibold text-rust-dark print:hidden">Modifier mon profil</Link>
              </div>
            </div>
          </Section>

          <Section title="Tes rendez-vous">
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ["Après chaque séance", "Note ton ressenti en deux clics sur l'accueil. Le coach s'en sert pour doser la suite."],
                ["Chaque semaine", "Le coach te propose la semaine suivante. Tu la retouches si besoin, puis tu valides."],
                ["Vendredi 16 h", user.remindersEnabled ? "Un petit rappel par email si l'app n'a pas eu de nouvelles de toi depuis une semaine." : "Rappel du vendredi désactivé. Tu peux le remettre dans Moi."],
                ["Toutes les 8 à 12 semaines", "Un test de zones pour suivre tes progrès et garder des repères justes."],
              ].map(([k, t]) => (
                <div key={k} className="border-t-[3px] border-ink pt-2.5">
                  <p className="title-cd text-2xl text-rust">{k}</p>
                  <p className="mt-1 text-sm text-muted">{t}</p>
                </div>
              ))}
            </div>
          </Section>

          <footer className="border-t border-line px-5 py-5 text-xs text-muted sm:px-8">
            Le coach n&apos;est pas médecin. Une douleur qui persiste, s&apos;aggrave ou modifie ta foulée, c&apos;est une consultation, pas une adaptation de séance.
          </footer>
        </article>
      </main>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-line px-5 py-7 sm:px-8 print:break-inside-avoid">
      <h2 className="title-cd mb-4 text-[1.9rem]">{title}</h2>
      {children}
    </section>
  );
}

function Legend({ items }: { items: [string, string][] }) {
  return (
    <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-muted">
      {items.map(([c, l]) => <span key={l} className="inline-flex items-center gap-2"><i className={`inline-block w-3.5 ${c.includes("h-") ? "" : "h-3 rounded-sm"} ${c}`} />{l}</span>)}
    </div>
  );
}

const M = { l: 40, r: 8, t: 10, b: 26 };
/** Deux tailles de dessin : étroite sur téléphone (une date sur deux), large ailleurs. Textes lisibles dans les deux cas. */
const SIZES = [{ W: 360, H: 220, every: 2, cls: "sm:hidden" }, { W: 640, H: 200, every: 1, cls: "hidden sm:block" }] as const;
type Size = (typeof SIZES)[number];

function Responsive({ render }: { render: (s: Size) => React.ReactNode }) {
  return <>{SIZES.map((s) => <div key={s.W} className={s.cls}>{render(s)}</div>)}</>;
}

function niceMax(v: number, step: number) {
  return Math.max(step, Math.ceil(v / step) * step);
}

function VolumeChart({ weeks, size: { W, H, every } }: { weeks: BilanWeek[]; size: Size }) {
  const IW = W - M.l - M.r, IH = H - M.t - M.b;
  const maxH = niceMax(Math.max(...weeks.map((w) => Math.max(w.plannedSec, w.doneSec))) / 3600, 2);
  const ticks = [0, maxH / 2, maxH];
  const bw = IW / weeks.length;
  const y = (sec: number) => M.t + IH - (sec / 3600 / maxH) * IH;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Temps d'entraînement prévu et fait, semaine par semaine. Le détail est dans le tableau Semaine par semaine.">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={M.l} x2={W - M.r} y1={y(t * 3600)} y2={y(t * 3600)} stroke="var(--color-line)" />
          <text x={M.l - 6} y={y(t * 3600) + 4} textAnchor="end" fontSize="11" fill="var(--color-muted)">{t} h</text>
        </g>
      ))}
      {weeks.map((w, i) => {
        const x = M.l + i * bw, g = bw * 0.16, inner = bw - 2 * g;
        const bar = (sec: number, bx: number, bwid: number, fill: string) => sec > 0 && (
          <rect x={bx} y={y(sec)} width={bwid} height={Math.max(2, M.t + IH - y(sec))} rx="3" fill={fill} />
        );
        return (
          <g key={w.ws}>
            {bar(w.plannedSec, x + g, inner, "var(--color-line)")}
            {!w.future && bar(w.doneSec, x + g + inner * 0.2, inner * 0.6, "var(--color-rust)")}
            <text x={x + bw / 2} y={H - 8} textAnchor="middle" fontSize="11" fill={w.current ? "var(--color-ink)" : "var(--color-muted)"} fontWeight={w.current ? 700 : 400}>{(weeks.length - 1 - i) % every ? "" : short(w.ws)}</text>
            <rect x={x} y={M.t} width={bw} height={IH} fill="transparent">
              <title>{`Semaine du ${short(w.ws)}${w.future ? " (à venir)" : w.current ? " (en cours)" : ""} : prévu ${hours(w.plannedSec)}${w.future ? "" : `, fait ${hours(w.doneSec)}`}`}</title>
            </rect>
          </g>
        );
      })}
    </svg>
  );
}

function ConditionChart({ weeks, proj, size: { W, H, every } }: { weeks: BilanWeek[]; proj: (number | null)[]; size: Size }) {
  const IW = W - M.l - M.r, IH = H - M.t - M.b;
  const vals = [...weeks.map((w) => w.ctl), ...proj].filter((x): x is number => x != null);
  const lo = Math.max(0, Math.floor((Math.min(...vals) - 3) / 10) * 10), hi = niceMax(Math.max(...vals) + 3, 10);
  const ticks = [lo, (lo + hi) / 2, hi];
  const bw = IW / weeks.length;
  const cx = (i: number) => M.l + i * bw + bw / 2;
  const y = (v: number) => M.t + IH - ((v - lo) / (hi - lo)) * IH;
  const real = weeks.map((w, i) => (w.ctl != null && !w.future ? { i, v: w.ctl } : null)).filter((p): p is { i: number; v: number } => p != null);
  const lastReal = real.at(-1);
  const projPts = [...(lastReal ? [lastReal] : []), ...proj.map((v, i) => (v != null && (!lastReal || i > lastReal.i) ? { i, v } : null)).filter((p): p is { i: number; v: number } => p != null)];
  const path = (pts: { i: number; v: number }[]) => pts.map((p, k) => `${k ? "L" : "M"}${cx(p.i).toFixed(1)} ${y(p.v).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Condition semaine par semaine${lastReal ? `, ${Math.round(lastReal.v)} aujourd'hui` : ""}${projPts.length > 1 ? `, ${Math.round(projPts.at(-1)!.v)} projetés dans deux semaines` : ""}.`}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={M.l} x2={W - M.r} y1={y(t)} y2={y(t)} stroke="var(--color-line)" />
          <text x={M.l - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--color-muted)">{t}</text>
        </g>
      ))}
      {weeks.map((w, i) => <text key={w.ws} x={cx(i)} y={H - 8} textAnchor="middle" fontSize="11" fill={w.current ? "var(--color-ink)" : "var(--color-muted)"} fontWeight={w.current ? 700 : 400}>{(weeks.length - 1 - i) % every ? "" : short(w.ws)}</text>)}
      {projPts.length > 1 && <path d={path(projPts)} fill="none" stroke="var(--color-rust)" strokeWidth="2" strokeDasharray="5 5" />}
      {real.length > 1 && <path d={path(real)} fill="none" stroke="var(--color-rust)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />}
      {[...real, ...projPts.slice(1)].map((p, k) => {
        const projected = k >= real.length;
        return (
          <g key={p.i}>
            <circle cx={cx(p.i)} cy={y(p.v)} r="4.5" fill={projected ? "white" : "var(--color-rust)"} stroke="var(--color-rust)" strokeWidth="2" />
            <circle cx={cx(p.i)} cy={y(p.v)} r="14" fill="transparent">
              <title>{`Semaine du ${short(weeks[p.i].ws)} : condition ${Math.round(p.v)}${projected ? " (projection)" : ""}`}</title>
            </circle>
          </g>
        );
      })}
      {lastReal && <text x={cx(lastReal.i)} y={y(lastReal.v) - 10} textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--color-ink)">{Math.round(lastReal.v)}</text>}
    </svg>
  );
}

function WeekTable({ weeks }: { weeks: BilanWeek[] }) {
  const rows = weeks.filter((w) => !w.future).reverse();
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-[13px] tabular-nums sm:text-sm">
        <thead>
          <tr className="border-b-2 border-ink text-right text-[13px] text-muted">
            <th className="py-2 pr-2 text-left font-semibold">Semaine du</th>
            <th className="px-2 py-2 font-semibold">Prévu</th>
            <th className="px-2 py-2 font-semibold">Fait</th>
            <th className="hidden px-2 py-2 font-semibold sm:table-cell">Séances</th>
            <th className="px-2 py-2 font-semibold">Plan suivi</th>
            <th className="py-2 pl-2 font-semibold">Cond.</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((w) => (
            <tr key={w.ws} className="border-b border-line text-right">
              <td className="py-2 pr-2 text-left">{short(w.ws)}{w.current && <span className="ml-1.5 text-xs text-muted">en cours</span>}</td>
              <td className="px-2 py-2">{w.plannedSec ? hours(w.plannedSec) : "–"}</td>
              <td className="px-2 py-2">{hours(w.doneSec)}</td>
              <td className="hidden px-2 py-2 sm:table-cell">{w.doneCount}{w.plannedCount ? ` / ${w.plannedCount}` : ""}</td>
              <td className={`px-2 py-2 ${w.ratio != null && w.ratio < 0.5 && !w.current ? "font-semibold text-rust-dark" : ""}`}>{w.ratio != null && !w.current ? `${Math.round(w.ratio * 100)} %` : "–"}</td>
              <td className="py-2 pl-2">{w.ctl != null ? Math.round(w.ctl) : "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
