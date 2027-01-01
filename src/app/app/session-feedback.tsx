"use client";
import { useState, useTransition } from "react";
import { saveSessionFeedback } from "./actions";

const RPE_HINT: Record<number, string> = {
  1: "Très facile", 2: "Facile", 3: "Facile", 4: "Confortable", 5: "Un peu soutenu",
  6: "Soutenu", 7: "Difficile", 8: "Très difficile", 9: "Presque à fond", 10: "À fond",
};
// Même échelle que « feel » dans intervals.icu (1 très fort ... 5 très faible), affichée de faible à fort.
const FEEL = [
  [5, "Très faible"], [4, "Faible"], [3, "Moyen"], [2, "Fort"], [1, "Très fort"],
] as const;

export function SessionFeedbackCard({ activityId, date, label, synced = false }: {
  activityId: string; date: string; label: string;
  /** Séance arrivée de la montre (intervals.icu) plutôt que cochée dans l'app. */
  synced?: boolean;
}) {
  const [rpe, setRpe] = useState<number | null>(null);
  const [feel, setFeel] = useState<number | null>(null);
  const [pending, start] = useTransition();
  const send = (r: number | null, f: number | null) => start(() => saveSessionFeedback(activityId, date, r, f));

  return (
    <div className="card space-y-4 border-rust/30">
      <div>
        <p className="font-semibold text-bark">{synced ? "Ta séance est arrivée, comment s'est-elle passée ?" : "Comment s'est passée ta séance ?"}</p>
        <p className="text-sm text-ink/70">{label}. Deux clics, et le coach en tiendra compte pour la suite.</p>
      </div>
      <div>
        <p className="label">Effort ressenti, de 1 à 10</p>
        <div className="grid grid-cols-10 gap-1">
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <button key={n} type="button" onClick={() => setRpe(n)} aria-pressed={rpe === n}
              className={`rounded-lg border py-2 text-sm font-semibold ${rpe === n ? "border-rust bg-rust text-white" : "border-bark/15 bg-white text-bark"}`}>{n}</button>
          ))}
        </div>
        <p className="mt-1 h-5 text-sm text-ink/60">{rpe ? RPE_HINT[rpe] : "1 très facile, 10 à fond"}</p>
      </div>
      <div>
        <p className="label">Ton niveau d&apos;énergie pendant la séance</p>
        <div className="flex flex-wrap gap-1.5">
          {FEEL.map(([n, l]) => (
            <button key={n} type="button" onClick={() => setFeel(n)} aria-pressed={feel === n}
              className={`rounded-full border px-3 py-1.5 text-sm ${feel === n ? "border-rust bg-rust text-white" : "border-bark/15 bg-white text-bark"}`}>{l}</button>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-3">
        <button type="button" className="btn-primary" disabled={pending || (rpe == null && feel == null)} onClick={() => send(rpe, feel)}>
          {pending ? "Enregistrement..." : "Enregistrer"}
        </button>
        <button type="button" className="text-sm text-ink/60 underline" disabled={pending} onClick={() => send(null, null)}>Passer</button>
      </div>
    </div>
  );
}
