import { AskButton } from "./ask";

/** Tant qu'aucune séance n'existe : une carte plutôt que deux semaines de « Repos ». */
export function EmptyWeek() {
  return (
    <div className="card">
      <h2 className="title-cd text-2xl">Ta semaine</h2>
      <p className="mt-1 text-sm text-ink/75">Elle apparaîtra ici dès que tu auras validé la proposition du coach.</p>
      <AskButton label="Propose-moi ma semaine à venir" text="Propose-moi ma semaine à venir." className="btn-primary mt-3" send />
    </div>
  );
}
