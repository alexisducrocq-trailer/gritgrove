"use client";
import { useState, useTransition } from "react";
import type { ProposedWorkout } from "@/db/schema";
import { CoachAvatar } from "@/components/avatar";
import { ConnectDialog } from "@/components/connect-dialog";
import { IntervalsGains } from "@/components/intervals-pitch";
import { acceptProposal, discardProposal, removeProposedWorkout } from "./actions";
import { useAskCoach } from "./ask";
import { SPORT_LABEL } from "@/lib/sports";
import { readableSession } from "@/lib/session-text";

function dayLabel(date: string) {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}
function fmtMin(m: number) {
  return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : `${m} min`;
}

export function ProposalCard({ summary, workouts, removals, connected, watch = "montre", oauthReady = true, local = false, firstWeek = false }: {
  summary: string;
  workouts: ProposedWorkout[];
  removals: { event_id: number; label: string }[];
  connected: boolean;
  watch?: "montre" | "telephone" | "aucun";
  oauthReady?: boolean;
  /** Pas de compte intervals.icu : on peut valider en gardant les séances dans GritGrove. */
  local?: boolean;
  /** Aucune proposition validée jusqu'ici : on valide d'abord, on propose de relier la montre ensuite. */
  firstWeek?: boolean;
}) {
  const [pending, start] = useTransition();
  const askCoach = useAskCoach();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const total = workouts.reduce((a, w) => a + w.duration_minutes, 0);
  // Après la première semaine, chaque nouvelle proposition met en avant ce que la montre reliée apporte.
  const pitch = !connected && local && watch === "montre" && !firstWeek;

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
          <p className="mt-1 text-xs text-ink/50">{workouts.length} séance{workouts.length > 1 ? "s" : ""}, {fmtMin(total)} au total.{watch === "montre" || connected ? " Rien n'est envoyé sur ta montre avant ta validation." : ""}</p>
        </div>
      </div>

      <ul className="divide-y divide-bark/5">
        {workouts.map((w, i) => (
          <li key={`${w.date}-${i}`} className="px-5 py-2.5 text-sm">
            <details>
              <summary className="flex cursor-pointer list-none items-start gap-3">
                <span className="w-24 shrink-0 pt-0.5 text-ink/60">{dayLabel(w.date)}</span>
                {/* Nom en entier (sur deux lignes si besoin) et durée sur sa propre ligne : c'est elle qui dit si la semaine est faisable. */}
                <span className="min-w-0 flex-1">
                  <span className="block">
                    <span className="mr-1.5 inline-block rounded border border-dashed border-rust px-1.5 text-xs font-semibold text-rust-dark">{SPORT_LABEL[w.sport] ?? w.sport}</span>
                    {w.name}
                  </span>
                  <span className="block font-semibold text-bark">
                    {fmtMin(w.duration_minutes)}
                    {w.fixed && <span className="ml-1 text-xs font-normal text-ink/60">(déjà prévue dans ta semaine)</span>}
                    {w.external_id && <span className="ml-1 text-xs font-normal text-ink/40">(modifie une séance prévue)</span>}
                  </span>
                </span>
              </summary>
              <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-paper p-3 font-sans text-xs text-ink/80">{readableSession(w.description, w.sport, w.duration_minutes)}</pre>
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
        {pitch && <IntervalsGains already />}
        <div className="flex flex-wrap gap-2">
          {connected ? (
            <button type="button" className="btn-primary" disabled={pending} onClick={accept}>
              {pending ? "Envoi..." : "Valider et envoyer sur ma montre"}
            </button>
          ) : local && (watch !== "montre" || firstWeek) ? (
            <button type="button" className="btn-primary" disabled={pending} onClick={accept}>
              {pending ? "Validation..." : "Valider ma semaine"}
            </button>
          ) : (
            <ConnectDialog label={pending ? "Envoi..." : "Relier ma montre et valider"} watch={watch} oauthReady={oauthReady} onConnected={accept} />
          )}
          <button type="button" className="btn-ghost" onClick={() => askCoach("J'aimerais ajuster ta proposition : ")}>Demander un ajustement</button>
        </div>
        {pitch && (
          <p className="text-xs text-ink/60">
            <button type="button" disabled={pending} onClick={accept} className="font-semibold text-rust-dark underline">Valider sans montre pour l&apos;instant</button>
          </p>
        )}
        {!connected && local && watch === "montre" && firstWeek && (
          <div className="text-xs text-ink/60">Commence par valider ta semaine. Ensuite, on relie ta montre pour que tes séances s&apos;y chargent toutes seules.{" "}
            <ConnectDialog label="Ou la relier tout de suite" className="font-semibold text-rust-dark underline" watch={watch} oauthReady={oauthReady} onConnected={accept} />
          </div>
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
