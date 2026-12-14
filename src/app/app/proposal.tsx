"use client";
import { useState, useTransition } from "react";
import type { ProposedWorkout } from "@/db/schema";
import { CoachAvatar } from "@/components/avatar";
import { ConnectDialog } from "@/components/connect-dialog";
import { acceptProposal, discardProposal, removeProposedWorkout } from "./actions";
import { useAskCoach } from "./ask";
import { SPORT_LABEL } from "@/lib/sports";

function dayLabel(date: string) {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}
function fmtMin(m: number) {
  return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : `${m} min`;
}

export function ProposalCard({ summary, workouts, removals, connected, watch = "montre", oauthReady = true, local = false }: {
  summary: string;
  workouts: ProposedWorkout[];
  removals: { event_id: number; label: string }[];
  connected: boolean;
  watch?: "montre" | "telephone" | "aucun";
  oauthReady?: boolean;
  /** Pas de compte intervals.icu : on peut valider en gardant les séances dans GritGrove. */
  local?: boolean;
}) {
  const [pending, start] = useTransition();
  const askCoach = useAskCoach();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const total = workouts.reduce((a, w) => a + w.duration_minutes, 0);

  function accept() {
    setMessage(null);
    start(async () => {
      const r = await acceptProposal();
      setMessage(r.ok && r.local
        ? { ok: true, text: `C'est validé : ${r.written} séance${r.written > 1 ? "s" : ""} dans ton plan. Coche-les quand tu les as faites, je m'adapte à ce que tu fais vraiment.` }
        : r.ok
        ? { ok: true, text: `C'est envoyé : ${r.written} séance${r.written > 1 ? "s" : ""} dans ton calendrier. Elles arrivent sur ta montre à la prochaine synchronisation.` }
        : { ok: false, text: r.message });
    });
  }

  return (
    <div className="card border-2 border-rust/40 p-0">
      <div className="flex items-start gap-3 border-b border-bark/10 px-5 py-4">
        <CoachAvatar size={40} />
        <div className="min-w-0">
          <h2 className="title-cd text-2xl">Ma proposition</h2>
          <p className="mt-1 text-sm text-ink/80">{summary}</p>
          <p className="mt-1 text-xs text-ink/50">{workouts.length} séance{workouts.length > 1 ? "s" : ""}, {fmtMin(total)} au total. Rien n&apos;est envoyé sur ta montre avant ta validation.</p>
        </div>
      </div>

      <ul className="divide-y divide-bark/5">
        {workouts.map((w, i) => (
          <li key={`${w.date}-${i}`} className="px-5 py-2.5 text-sm">
            <details>
              <summary className="flex cursor-pointer list-none items-center gap-3">
                <span className="w-24 shrink-0 capitalize text-ink/60">{dayLabel(w.date)}</span>
                <span className="min-w-0 flex-1 truncate">
                  <span className="mr-1.5 inline-block rounded border border-dashed border-rust px-1.5 text-xs font-semibold text-rust-dark">{SPORT_LABEL[w.sport] ?? w.sport}</span>
                  {w.name} <span className="text-ink/50">{fmtMin(w.duration_minutes)}</span>
                  {w.external_id && <span className="ml-1 text-xs text-ink/40">(modifie une séance prévue)</span>}
                </span>
              </summary>
              <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-paper p-3 font-sans text-xs text-ink/80">{w.description}</pre>
              <div className="mt-2 flex gap-4">
                <button type="button" className="text-xs font-medium text-rust-dark hover:underline"
                  onClick={() => askCoach(`À propos de la séance « ${w.name} » du ${dayLabel(w.date)} : `)}>
                  Faire une remarque
                </button>
                <button type="button" disabled={pending} className="text-xs font-medium text-ink/50 hover:underline"
                  onClick={() => start(() => removeProposedWorkout(i))}>
                  Retirer cette séance
                </button>
              </div>
            </details>
          </li>
        ))}
        {removals.map((r) => (
          <li key={r.event_id} className="px-5 py-2.5 text-sm text-ink/50 line-through">{r.label} (retirée du calendrier)</li>
        ))}
      </ul>

      <div className="space-y-3 border-t border-bark/10 px-5 py-4">
        {message && <p className={`text-sm ${message.ok ? "text-bark" : "text-rust-dark"}`}>{message.text}</p>}
        <div className="flex flex-wrap gap-2">
          {connected ? (
            <button type="button" className="btn-primary" disabled={pending} onClick={accept}>
              {pending ? "Envoi..." : "Valider et envoyer sur ma montre"}
            </button>
          ) : local && watch !== "montre" ? (
            <button type="button" className="btn-primary" disabled={pending} onClick={accept}>
              {pending ? "Validation..." : "Valider ma semaine"}
            </button>
          ) : (
            <ConnectDialog label={pending ? "Envoi..." : "Relier ma montre et valider"} watch={watch} oauthReady={oauthReady} onConnected={accept} />
          )}
          <button type="button" className="btn-ghost" onClick={() => askCoach("J'aimerais ajuster ta proposition : ")}>Demander un ajustement</button>
        </div>
        {!connected && local && watch === "montre" && (
          <p className="text-xs text-ink/60">Pour que ces séances arrivent sur ta montre, on relie ton compte intervals.icu sans quitter GritGrove.{" "}
            <button type="button" disabled={pending} onClick={accept} className="font-semibold text-rust-dark underline">Ou valider sans montre pour l&apos;instant</button>
          </p>
        )}
        {!connected && local && watch !== "montre" && (
          <p className="text-xs text-ink/60">Tes séances restent dans GritGrove : tu les coches quand elles sont faites. Une montre plus tard ? Tu pourras la relier depuis les réglages.</p>
        )}
        <button type="button" disabled={pending} onClick={() => start(() => discardProposal())} className="text-xs text-ink/50 hover:underline">
          Ignorer cette proposition
        </button>
      </div>
    </div>
  );
}
