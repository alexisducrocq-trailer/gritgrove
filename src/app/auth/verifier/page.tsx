import { Logo } from "@/components/brand";

export const metadata = { title: "Connexion" };

// Le lien de l'email mène ici, et le jeton n'est consommé qu'au clic sur le bouton :
// les antivirus de messagerie qui ouvrent les liens ne le brûlent pas.
export default async function VerifierPage({ searchParams }: PageProps<"/auth/verifier">) {
  const sp = await searchParams;
  const token = typeof sp.token === "string" ? sp.token : "";
  const error = sp.erreur === "1" || typeof sp.error === "string";
  return (
    <main className="mx-auto flex min-h-full w-full max-w-md flex-col justify-center px-4 py-10">
      <div className="mb-8"><Logo /></div>
      {error || !token ? (
        <div className="card">
          <h1 className="font-display text-2xl text-bark">Lien expiré ou déjà utilisé</h1>
          <p className="mt-2 text-ink/75">Si tu as un mot de passe, connecte-toi avec. Sinon, demande un nouveau lien depuis la page de connexion.</p>
          <a href="/connexion" className="btn-primary mt-6 w-full">Aller à la connexion</a>
        </div>
      ) : (
        <form action="/api/auth/magic-link/verify" method="get" className="card">
          <h1 className="font-display text-2xl text-bark">Prêt à te connecter</h1>
          <p className="mt-2 text-ink/75">Un clic pour confirmer et ouvrir ton espace GritGrove sur cet appareil.</p>
          <input type="hidden" name="token" value={token} />
          <input type="hidden" name="callbackURL" value="/auth/suite" />
          <input type="hidden" name="errorCallbackURL" value="/auth/verifier?erreur=1" />
          <button type="submit" className="btn-primary mt-6 w-full">Me connecter</button>
        </form>
      )}
    </main>
  );
}
