import { Logo } from "@/components/brand";
import { ConfirmForm } from "./form";

export const metadata = { title: "Confirmer mon adresse" };

export default async function ConfirmerPage({ searchParams }: PageProps<"/auth/confirmer">) {
  const sp = await searchParams;
  const token = typeof sp.token === "string" ? sp.token : "";
  const error = sp.erreur === "1";
  return (
    <main className="mx-auto flex min-h-full w-full max-w-md flex-col justify-center px-4 py-10">
      <div className="mb-8"><Logo /></div>
      {error || !token ? (
        <div className="card">
          <h1 className="font-display text-2xl text-bark">Lien expiré ou déjà utilisé</h1>
          <p className="mt-2 text-ink/75">Si ton adresse est déjà confirmée, connecte-toi avec ton mot de passe. Sinon, connecte-toi quand même : on te renverra un email de confirmation.</p>
          <a href="/connexion" className="btn-primary mt-6 w-full">Aller à la connexion</a>
        </div>
      ) : (
        <ConfirmForm token={token} />
      )}
    </main>
  );
}
