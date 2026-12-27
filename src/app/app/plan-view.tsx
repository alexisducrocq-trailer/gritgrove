import { EXTERNAL_PREFIX } from "@/lib/intervals";
import type { ProposedWorkout } from "@/db/schema";
import { AskButton } from "./ask";
import { LocalDoneButton } from "./local-done";
import { CantDoLink } from "./cant-do";
import { dayLabel, fmtMin, sessionText, type Day, type loadTraining } from "./training";

type T = Awaited<ReturnType<typeof loadTraining>>;

/**
 * Semaines à afficher, dans l'ordre. Une semaine sans rien (ni prévu, ni fait, ni proposé) n'est pas listée :
 * sept lignes « Repos » font croire qu'une validation n'a pas marché. Si plus rien n'est à faire cette
 * semaine et que la suivante est prévue, la semaine à venir passe en premier.
 */
function weekOrder(days: Day[], today: string, proposedByDate: Map<string, ProposedWorkout[]>) {
  const has = (w: number) => days.slice(w * 7, w * 7 + 7).some((d) => d.planned.length || d.done.length || proposedByDate.get(d.date)?.length);
  const ahead = (w: number) => days.slice(w * 7, w * 7 + 7).some((d) => d.date >= today && (d.planned.length || proposedByDate.get(d.date)?.length));
  const weeks = [0, 1].filter(has);
  return weeks.length === 2 && !ahead(0) && ahead(1) ? [1, 0] : weeks;
}

/** Régularité et plan détaillé des deux semaines (onglet Plan, et colonne de gauche sur ordinateur). */
export function PlanView({ today, days, regularity, showRegularity, pastWithPlan, regularityPct, proposedByDate, local = false, isRegularDay = () => false }: {
  today: string; days: Day[]; regularity: T["regularity"]; showRegularity: boolean; pastWithPlan: T["pastWithPlan"];
  regularityPct: number | null; proposedByDate: Map<string, ProposedWorkout[]>; local?: boolean;
  /** Séance régulière déclarée ce jour-là : on ne peut pas écrire « Repos ». */
  isRegularDay?: (date: string) => boolean;
}) {
  return (
    <>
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
          {weekOrder(days, today, proposedByDate).map((w, rank) => (
            <div key={w} className="card p-0">
              <h2 className="title-cd border-b border-line px-5 py-3.5 text-2xl">{w === 0 ? "Plan de la semaine" : rank === 0 ? "Ta semaine à venir" : "Semaine prochaine"}</h2>
              <ul className="divide-y divide-bark/5">
                {days.slice(w * 7, w * 7 + 7).map((d) => {
                  const isToday = d.date === today;
                  const past = d.date < today;
                  return (
                    <li key={d.date} className={`flex gap-3 px-5 py-2.5 text-sm ${isToday ? "bg-cream" : ""}`}>
                      <span className={`w-24 shrink-0 ${isToday ? "font-semibold text-rust-dark" : "text-ink/60"}`}>{dayLabel(d.date)}</span>
                      <div className="min-w-0 flex-1 space-y-1">
                        {d.done.map((a) => (
                          <p key={a.id}>
                            <span className="mr-1.5 inline-block rounded bg-peach px-1.5 text-xs font-semibold text-bark">fait</span>
                            {a.name ?? a.type} <span className="text-ink/50">{fmtMin(a.moving_time)}{a.distance ? `, ${(a.distance / 1000).toFixed(1)} km` : ""}</span>
                          </p>
                        ))}
                        {d.planned.filter((e) => !((past || local) && e.paired_activity_id)).map((e) => (
                          <details key={e.id} className="group">
                            <summary className={`cursor-pointer list-none ${past ? "text-ink/40 line-through" : ""}`}>
                              {e.category === "WORKOUT" && (
                                <span className={`mr-1.5 inline-block rounded px-1.5 text-xs font-semibold ${e.external_id?.startsWith(EXTERNAL_PREFIX) ? "bg-bark text-white" : "bg-bark/10 text-bark"}`}>prévu</span>
                              )}
                              {e.category.startsWith("RACE") && <span className="mr-1.5 inline-block rounded bg-rust px-1.5 text-xs font-semibold text-white">course</span>}
                              {e.name ?? e.type} <span className="text-ink/50">{fmtMin(e.moving_time)}</span>
                            </summary>
                            {e.description && <pre className="mt-1 whitespace-pre-wrap rounded-lg bg-paper p-3 font-sans text-xs text-ink/80">{sessionText(e)}</pre>}
                            {local && typeof e.local_id === "string" && d.date <= today && (
                              <LocalDoneButton id={e.local_id} done={Boolean(e.paired_activity_id)} className="mr-3 mt-1 text-xs font-semibold text-bark hover:underline" />
                            )}
                            {!past && e.category === "WORKOUT" && !e.paired_activity_id && (
                              <div className="mt-1"><CantDoLink name={e.name ?? e.type ?? "prévue"} day={dayLabel(d.date)} /></div>
                            )}
                            {!past && e.category === "WORKOUT" && (
                              <AskButton label="Demander une modification au coach" className="mt-1 text-xs font-medium text-rust-dark hover:underline"
                                text={`Je voudrais modifier la séance « ${e.name ?? e.type} » du ${dayLabel(d.date)} : `} />
                            )}
                          </details>
                        ))}
                        {(proposedByDate.get(d.date) ?? []).filter((w) => !w.external_id).map((w, j) => (
                          <p key={`p${j}`} className="text-ink/70">
                            <span className="mr-1.5 inline-block rounded border border-dashed border-rust px-1.5 text-xs font-semibold text-rust-dark">{w.fixed ? "déjà prévue" : "proposé"}</span>
                            {w.name} <span className="text-ink/50">{fmtMin(w.duration_minutes * 60)}</span>
                          </p>
                        ))}
                        {!d.done.length && !d.planned.length && !proposedByDate.get(d.date)?.length && (isRegularDay(d.date) ? <p className="text-ink/70">Ta séance régulière, déjà prévue</p> : <p className="text-ink/30">Repos</p>)}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
    </>
  );
}
