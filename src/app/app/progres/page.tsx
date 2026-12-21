import Link from "next/link";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { IntervalsClient, type IcuActivity, type IcuEvent, type IcuWellness } from "@/lib/intervals";
import { todayParis } from "@/lib/coach/context";
import { CoachAvatar } from "@/components/avatar";
import { AppHeader } from "../nav";
import { addDays, fmtMin, mondayOf } from "../training";

export const metadata = { title: "Progrès" };

const PERIODS = { semaine: { label: "Semaine", days: 7, prev: "vs les 7 jours d'avant" }, mois: { label: "Mois", days: 30, prev: "vs les 30 jours d'avant" }, annee: { label: "Année", days: 365, prev: "vs l'année d'avant" } } as const;
type Period = keyof typeof PERIODS;

const day = (a: { start_date_local: string }) => a.start_date_local.slice(0, 10);
const sumSec = (xs: IcuActivity[]) => xs.reduce((a, x) => a + (x.moving_time ?? 0), 0);
const km = (m: number) => (m / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 });
const sumKm = (xs: IcuActivity[]) => xs.reduce((a, x) => a + (x.distance ?? 0), 0) / 1000;

function hours(sec: number) {
  const h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60);
  return h ? `${h}h${String(m).padStart(2, "0")}` : `${m} min`;
}
function delta(now: number, before: number, fmt: (n: number) => string) {
  const d = now - before;
  if (!before && !now) return null;
  return { text: `${d >= 0 ? "+" : "-"}${fmt(Math.abs(d))}`, up: d >= 0 };
}

export default async function ProgresPage({ searchParams }: PageProps<"/app/progres">) {
  const user = await requireUser();
  const [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.userId, user.id));
  if (!profile?.onboardedAt) redirect("/onboarding");
  const sp = await searchParams;
  const period: Period = sp.p === "semaine" || sp.p === "annee" ? sp.p : "mois";
  const today = todayParis();
  const icu = await IntervalsClient.forUser(user.id);

  let acts: IcuActivity[] = [], events: IcuEvent[] = [], well: IcuWellness[] = [];
  let failed = false;
  if (icu) {
    try {
      [acts, events, well] = await Promise.all([
        icu.activities(addDays(today, -729), today),
        icu.events(addDays(mondayOf(today), -26 * 7), today),
        icu.wellness(addDays(today, -56), today),
      ]);
    } catch {
      failed = true;
    }
  }

  // Totaux de la période et de la période précédente
  const n = PERIODS[period].days;
  const cur = acts.filter((a) => day(a) > addDays(today, -n));
  const prev = acts.filter((a) => day(a) > addDays(today, -2 * n) && day(a) <= addDays(today, -n));
  const kpis = [
    { label: "Temps", value: hours(sumSec(cur)), d: delta(sumSec(cur), sumSec(prev), (x) => hours(x)) },
    { label: "Distance", value: `${Math.round(sumKm(cur))} km`, d: delta(sumKm(cur), sumKm(prev), (x) => `${Math.round(x)} km`) },
    { label: "Séances", value: String(cur.length), d: delta(cur.length, prev.length, (x) => String(x)) },
  ];

  // Volume par semaine, 8 dernières semaines (lundi à dimanche)
  const monday = mondayOf(today);
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const ws = addDays(monday, (i - 7) * 7), we = addDays(ws, 6);
    return { ws, sec: sumSec(acts.filter((a) => day(a) >= ws && day(a) <= we)), current: i === 7 };
  });
  const maxSec = Math.max(1, ...weeks.map((w) => w.sec));

  // Série : semaines terminées d'affilée avec au moins 80 % du temps prévu fait
  let streak = 0;
  for (let i = 1; i <= 26; i++) {
    const ws = addDays(monday, -7 * i), we = addDays(ws, 6);
    const planned = events.filter((e) => e.category === "WORKOUT" && day(e) >= ws && day(e) <= we).reduce((a, e) => a + (e.moving_time ?? 0), 0);
    if (!planned) break;
    if (sumSec(acts.filter((a) => day(a) >= ws && day(a) <= we)) / planned < 0.8) break;
    streak++;
  }

  // Condition (CTL) sur 8 semaines
  const ctl = well.filter((w) => w.ctl != null).map((w) => w.ctl!);
  const ctlGain = ctl.length > 1 ? Math.round(ctl[ctl.length - 1] - ctl[0]) : null;
  const lo = Math.min(...ctl), hi = Math.max(...ctl);
  const pts = ctl.map((v, i) => [(i / Math.max(1, ctl.length - 1)) * 320 + 5, 80 - ((v - lo) / Math.max(1, hi - lo)) * 64]);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");

  // Records sur un an
  const year = acts.filter((a) => day(a) > addDays(today, -365));
  const longest = [...year].sort((a, b) => (b.moving_time ?? 0) - (a.moving_time ?? 0))[0];
  const farthest = [...year].sort((a, b) => (b.distance ?? 0) - (a.distance ?? 0))[0];
  const bigWeek = Array.from({ length: 52 }, (_, i) => {
    const ws = addDays(monday, -7 * i), we = addDays(ws, 6);
    return { ws, sec: sumSec(year.filter((a) => day(a) >= ws && day(a) <= we)) };
  }).sort((a, b) => b.sec - a.sec)[0];
  const short = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });

  return (
    <div className="flex min-h-full flex-col">
      <AppHeader />
      <main className="mx-auto w-full max-w-2xl space-y-5 px-4 py-5">
        <h1 className="title-cd text-[2.6rem]">Tes progrès</h1>

        <Link href="/app/bilan" className="flex items-center gap-4 rounded-[18px] bg-night p-4 text-white hover:bg-night/90">
          <CoachAvatar size={48} />
          <span className="flex-1">
            <span className="title-cd block text-[1.5rem] text-peach">Mon bilan</span>
            <span className="block text-sm text-white/75">Prévu et fait, condition, point du coach : toute ta préparation sur une page.</span>
          </span>
          <span aria-hidden="true" className="text-2xl text-white/60">›</span>
        </Link>

        {!icu || failed ? (
          <div className="card">
            <p className="text-sm text-ink/75">{failed ? "intervals.icu ne répond pas pour le moment. Tes progrès s'afficheront dès son retour." : "Tes progrès s'appuient sur les séances que remonte ta montre. Sans montre, coche tes séances dans l'onglet Plan : le coach les prend en compte pour ajuster la suite."}</p>
            {!failed && <Link href="/app/plan" className="btn-ghost mt-3">Voir mon plan</Link>}
          </div>
        ) : !acts.length ? (
          <div className="card flex items-center gap-3">
            <CoachAvatar size={44} />
            <p className="text-sm text-ink/80">Pas encore de séance enregistrée. Tes chiffres apparaîtront ici après ta première sortie.</p>
          </div>
        ) : (
          <>
            <nav aria-label="Période" className="grid grid-cols-3 rounded-full bg-line p-1">
              {(Object.keys(PERIODS) as Period[]).map((p) => (
                <Link key={p} href={`/app/progres?p=${p}`} aria-current={p === period ? "page" : undefined} scroll={false}
                  className={`rounded-full py-2.5 text-center text-sm font-semibold ${p === period ? "bg-night text-white" : "text-ink/75"}`}>
                  {PERIODS[p].label}
                </Link>
              ))}
            </nav>

            <div className="grid grid-cols-3 gap-2">
              {kpis.map((k) => (
                <div key={k.label} className="rounded-2xl border border-line bg-white p-3">
                  <p className="title-cd text-[1.75rem]">{k.value}</p>
                  <p className="mt-1 text-xs font-semibold">{k.label}</p>
                  {k.d && <p className={`text-[11px] font-semibold ${k.d.up ? "text-[#2F7A3E]" : "text-muted"}`}>{k.d.text}</p>}
                </div>
              ))}
            </div>
            <p className="-mt-3 text-xs text-muted">Évolution {PERIODS[period].prev}.</p>

            <div className="card">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <h2 className="title-cd text-2xl">Volume par semaine</h2>
                <span className="text-xs text-muted">8 dernières semaines</span>
              </div>
              <div className="mt-4 flex h-32 items-end gap-2">
                {weeks.map((w) => (
                  <div key={w.ws} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                    <span className="text-[10px] font-semibold text-muted">{w.sec ? hours(w.sec) : ""}</span>
                    <div className={`w-full rounded-md ${w.current ? "bg-peach" : "bg-rust"}`} style={{ height: `${Math.max(4, (w.sec / maxSec) * 78)}%` }}
                      title={`Semaine du ${short(w.ws)} : ${fmtMin(w.sec) || "0 min"}`} />
                    <span className="text-[10px] text-muted">{new Date(`${w.ws}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "numeric", timeZone: "UTC" })}</span>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-xs text-muted">La barre claire, c&apos;est la semaine en cours.</p>
            </div>

            {streak >= 2 && (
              <div className="flex items-center gap-4 rounded-[18px] bg-night p-4 text-white">
                <CoachAvatar size={56} />
                <div>
                  <p className="title-cd text-[1.6rem] text-peach">{streak} semaines d&apos;affilée</p>
                  <p className="mt-0.5 text-sm text-white/75">à faire au moins 80 % de ton plan. Continue comme ça.</p>
                </div>
              </div>
            )}

            {ctl.length > 1 && (
              <div className="card">
                <div className="flex items-baseline justify-between">
                  <h2 className="title-cd text-2xl">Ta condition</h2>
                  {ctlGain != null && <span className={`text-xs font-bold ${ctlGain >= 0 ? "text-[#2F7A3E]" : "text-muted"}`}>{ctlGain >= 0 ? "+" : ""}{ctlGain} en 8 semaines</span>}
                </div>
                <svg viewBox="0 0 330 90" className="mt-3 h-24 w-full" role="img" aria-label={`Condition sur 8 semaines, de ${Math.round(ctl[0])} à ${Math.round(ctl[ctl.length - 1])}`}>
                  <path d={`${line} L325 90 L5 90 Z`} fill="#F2A16D" opacity=".18" />
                  <path d={line} fill="none" stroke="#C65E33" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                  <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="5" fill="#C65E33" />
                </svg>
                <p className="mt-1 text-sm text-ink/80">
                  {ctlGain == null ? "" : ctlGain > 1 ? "Ton niveau de fond monte doucement, c'est exactement ce qu'on cherche." : ctlGain < -3 ? "Ton niveau de fond baisse un peu. Normal après une coupure ou une course, il remontera vite." : "Ton niveau de fond est stable."}
                </p>
              </div>
            )}

            <div className="card py-2">
              <h2 className="title-cd pt-2 pb-1 text-2xl">Tes records de l&apos;année</h2>
              <dl className="divide-y divide-line text-sm">
                {longest && <div className="flex justify-between gap-3 py-2.5"><dt>Plus longue séance</dt><dd className="font-semibold">{fmtMin(longest.moving_time)}{longest.distance ? `, ${km(longest.distance)} km` : ""}</dd></div>}
                {farthest?.distance ? <div className="flex justify-between gap-3 py-2.5"><dt>Plus longue distance</dt><dd className="font-semibold">{km(farthest.distance)} km, le {short(day(farthest))}</dd></div> : null}
                {bigWeek?.sec ? <div className="flex justify-between gap-3 py-2.5"><dt>Plus grosse semaine</dt><dd className="font-semibold">{hours(bigWeek.sec)}, sem. du {short(bigWeek.ws)}</dd></div> : null}
              </dl>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
