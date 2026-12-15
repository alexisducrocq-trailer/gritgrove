import { Logo } from "@/components/brand";
import { NewPasswordForm } from "./form";

export const metadata = { title: "Nouveau mot de passe" };

// Comme pour le lien de connexion, le jeton n'est consommé qu'à l'envoi du formulaire (POST).
export default async function NouveauMotDePassePage({ searchParams }: PageProps<"/auth/mot-de-passe">) {
  const sp = await searchParams;
  const token = typeof sp.token === "string" ? sp.token : "";
  const error = sp.erreur === "1";
  return (
    <main className="mx-auto flex min-h-full w-full max-w-md flex-col justify-center px-4 py-10">
      <div className="mb-8"><Logo /></div>
      {error || !token ? (
        <div className="card">
          <h1 className="font-display text-2xl text-bark">Lien expiré ou déjà utilisé</h1>
          <p className="mt-2 text-ink/75">Demande un nouveau lien, il arrive en quelques secondes.</p>
          <a href="/mot-de-passe-oublie" className="btn-primary mt-6 w-full">Recevoir un nouveau lien</a>
        </div>
      ) : (
        <NewPasswordForm token={token} />
      )}
    </main>
  );
}
