import { ConnectDialog } from "@/components/connect-dialog";

/**
 * Ce que l'athlète gagne à relier intervals.icu. Montré après sa première semaine,
 * et surtout quand le coach vient de proposer de nouvelles séances.
 */
export function IntervalsGains({ already = false }: { already?: boolean }) {
  return (
    <div className="rounded-2xl bg-cream p-4">
      <p className="font-semibold text-bark">Relie ta montre, tes séances s&apos;y chargent toutes seules</p>
      <ul className="mt-2 space-y-1.5 text-sm text-ink/80">
        <li><span className="font-semibold">Sur ta montre ou ton GPS :</span> chaque séance arrive avec ses étapes, ta montre te guide pendant l&apos;effort.</li>
        <li><span className="font-semibold">Analysée après coup :</span> je reçois ta sortie (durée, allure, cardio) et j&apos;ajuste la suite à ce que tu as vraiment fait.</li>
      </ul>
      <p className="mt-2 text-xs text-ink/60">
        Il faut un compte intervals.icu gratuit, relié à ta montre. Compte environ 5 minutes, sans quitter GritGrove.
        {already ? " Les séances déjà validées partent aussi sur ta montre." : ""}
      </p>
    </div>
  );
}

export function IntervalsPitchCard({ watch, oauthReady }: { watch: "montre" | "telephone" | "aucun"; oauthReady: boolean }) {
  return (
    <div className="card space-y-3">
      <IntervalsGains already />
      <ConnectDialog label="Relier ma montre" className="btn-primary" watch={watch} oauthReady={oauthReady} />
    </div>
  );
}
