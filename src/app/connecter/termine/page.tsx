import { Closer } from "./closer";

export const metadata = { title: "Connexion intervals.icu" };

/** Fin de l'autorisation ouverte dans une fenêtre : prévient l'app puis se ferme. */
export default async function TerminePage({ searchParams }: PageProps<"/connecter/termine">) {
  const sp = await searchParams;
  const ok = sp.ok === "1";
  return (
    <main className="mx-auto max-w-sm px-6 py-16 text-center">
      <p className="title-cd text-3xl">{ok ? "C'est relié" : "La connexion n'a pas abouti"}</p>
      <p className="mt-3 text-sm text-muted">{ok ? "Tu peux fermer cette fenêtre, GritGrove prend le relais." : "Ferme cette fenêtre et réessaie depuis GritGrove."}</p>
      <Closer ok={ok} error={typeof sp.erreur === "string" ? sp.erreur : undefined} />
    </main>
  );
}
