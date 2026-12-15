import { redirect } from "next/navigation";
import { Logo } from "@/components/brand";
import { consumeLoginToken, homeAfterLogin } from "@/lib/auth";

export const metadata = { title: "Connexion" };

async function confirm(form: FormData) {
  "use server";
  const token = String(form.get("token") ?? "");
  const userId = token ? await consumeLoginToken(token) : null;
  if (!userId) redirect("/auth/verifier?erreur=1");
  redirect(await homeAfterLogin(userId));
}

// Le jeton n'est consommé qu'au clic (POST) : les antivirus de messagerie qui ouvrent les liens ne le brûlent pas.
export default async function VerifierPage({ searchParams }: PageProps<"/auth/verifier">) {
  const sp = await searchParams;
  const token = typeof sp.token === "string" ? sp.token : "";
  const error = sp.erreur === "1";
  return (
    <main className="mx-auto flex min-h-full w-full max-w-md flex-col justify-center px-4 py-10">
      <div className="mb-8"><Logo /></div>
      {error || !token ? (
        <div className="card">
          <h1 className="font-display text-2xl text-bark">Lien expiré ou déjà utilisé</h1>
          <p className="mt-2 text-ink/75">Si tu as déjà confirmé ton adresse, connecte-toi avec ton mot de passe. Sinon, demande un nouveau lien depuis la page de connexion.</p>
          <a href="/connexion" className="btn-primary mt-6 w-full">Aller à la connexion</a>
        </div>
      ) : (
        <form action={confirm} className="card">
          <h1 className="font-display text-2xl text-bark">Prêt à te connecter</h1>
          <p className="mt-2 text-ink/75">Un clic pour confirmer et ouvrir ton espace GritGrove sur cet appareil.</p>
          <input type="hidden" name="token" value={token} />
          <button type="submit" className="btn-primary mt-6 w-full">Me connecter</button>
        </form>
      )}
    </main>
  );
}
