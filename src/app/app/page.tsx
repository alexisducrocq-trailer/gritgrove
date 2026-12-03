import Link from "next/link";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { IntervalsAuthError, IntervalsClient, EXTERNAL_PREFIX, type IcuActivity, type IcuEvent, type IcuWellness } from "@/lib/intervals";
import { getHistory } from "@/lib/coach/engine";
import { todayParis } from "@/lib/coach/context";
import { AppHeader } from "./nav";
import { Chat } from "./chat";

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
  const icu = await IntervalsClient.forUser(user.id);
  const [conn] = await db.select().from(schema.intervalsConnections).where(eq(schema.intervalsConnections.userId, user.id));

  let events: IcuEvent[] = [], acts: IcuActivity[] = [], well: IcuWellness[] = [];
  let icuError: string | null = null;
  if (icu) {
    try {
      [events, acts, well] = await Promise.all([
        icu.events(start, end),
        icu.activities(start, today),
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
  const daysToGoal = profile.goalDate ? Math.round((Date.parse(profile.goalDate) - Date.parse(today)) / 86400_000) : null;
  const history = await getHistory(user.id);

  return (
    <div className="flex min-h-full flex-col">
      <AppHeader />
      <main className="mx-auto grid w-full max-w-6xl flex-1 gap-6 px-4 py-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <section className="space-y-4">
          <div className="card bg-forest text-white">
            <p className="text-sm text-white/70">{profile.firstName ? `${profile.firstName}, ` : ""}{profile.goalName ?? "Objectif : progresser"}</p>
            {daysToGoal != null && daysToGoal >= 0 ? (
              <p className="font-display text-3xl">J-{daysToGoal} <span className="text-lg text-white/70">({Math.floor(daysToGoal / 7)} semaines)</span></p>
            ) : (
              <p className="font-display text-2xl">Entraînement continu</p>
            )}
            {latest && (
              <div className="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
                <div className="rounded-lg bg-white/10 p-2"><p className="text-white/60">Condition</p><p className="text-xl font-semibold">{Math.round(latest.ctl!)}</p></div>
                <div className="rounded-lg bg-white/10 p-2"><p className="text-white/60">Fatigue</p><p className="text-xl font-semibold">{Math.round(latest.atl ?? 0)}</p></div>
                <div className="rounded-lg bg-white/10 p-2"><p className="text-white/60">Fraîcheur</p><p className="text-xl font-semibold text-anis">{Math.round((latest.ctl ?? 0) - (latest.atl ?? 0))}</p></div>
              </div>
            )}
          </div>

          {!conn || icuError === "expired" || conn.status === "expired" ? (
            <div className="card border-rust/30 bg-cream">
              <p className="font-semibold text-forest">{conn ? "Connexion intervals.icu expirée" : "intervals.icu n'est pas encore relié"}</p>
              <p className="mt-1 text-sm text-ink/75">Sans lui, le coach ne voit pas vos séances et ne peut rien envoyer sur votre montre.</p>
              <Link href="/connecter" className="btn-primary mt-3">Relier intervals.icu</Link>
            </div>
          ) : icuError ? (
            <p className="card text-sm text-ink/70">intervals.icu ne répond pas pour le moment. Votre carnet s&apos;affichera dès son retour.</p>
          ) : null}

          {[0, 1].map((w) => (
            <div key={w} className="card p-0">
              <h2 className="border-b border-forest/10 px-5 py-3 font-display text-lg text-forest">{w === 0 ? "Cette semaine" : "Semaine prochaine"}</h2>
              <ul className="divide-y divide-forest/5">
                {days.slice(w * 7, w * 7 + 7).map((d) => {
                  const isToday = d.date === today;
                  const past = d.date < today;
                  return (
                    <li key={d.date} className={`flex gap-3 px-5 py-2.5 text-sm ${isToday ? "bg-cream" : ""}`}>
                      <span className={`w-24 shrink-0 capitalize ${isToday ? "font-semibold text-rust-dark" : "text-ink/60"}`}>{dayLabel(d.date)}</span>
                      <div className="min-w-0 flex-1 space-y-1">
                        {d.done.map((a) => (
                          <p key={a.id} className="truncate">
                            <span className="mr-1.5 inline-block rounded bg-anis px-1.5 text-xs font-semibold text-forest">fait</span>
                            {a.name ?? a.type} <span className="text-ink/50">{fmtMin(a.moving_time)}{a.distance ? `, ${(a.distance / 1000).toFixed(1)} km` : ""}</span>
                          </p>
                        ))}
                        {d.planned.filter((e) => !(past && e.paired_activity_id)).map((e) => (
                          <details key={e.id} className="group">
                            <summary className={`cursor-pointer list-none truncate ${past ? "text-ink/40 line-through" : ""}`}>
                              {e.category === "WORKOUT" && (
                                <span className={`mr-1.5 inline-block rounded px-1.5 text-xs font-semibold ${e.external_id?.startsWith(EXTERNAL_PREFIX) ? "bg-forest text-white" : "bg-forest/10 text-forest"}`}>prévu</span>
                              )}
                              {e.category.startsWith("RACE") && <span className="mr-1.5 inline-block rounded bg-rust px-1.5 text-xs font-semibold text-white">course</span>}
                              {e.name ?? e.type} <span className="text-ink/50">{fmtMin(e.moving_time)}</span>
                            </summary>
                            {e.description && <pre className="mt-1 whitespace-pre-wrap rounded-lg bg-sand p-3 font-sans text-xs text-ink/80">{e.description}</pre>}
                          </details>
                        ))}
                        {!d.done.length && !d.planned.length && <p className="text-ink/30">Repos</p>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </section>

        <section className="lg:sticky lg:top-4 lg:h-[calc(100vh-7rem)]">
          <Chat
            initial={history.map((m) => ({ role: m.role as "user" | "assistant", content: m.content }))}
            firstName={profile.firstName}
            connected={Boolean(icu) && !icuError}
            hasPlan={events.some((e) => e.external_id?.startsWith(EXTERNAL_PREFIX))}
          />
        </section>
      </main>
    </div>
  );
}
