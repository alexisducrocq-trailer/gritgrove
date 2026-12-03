import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { Logo } from "@/components/brand";
import { consumeLoginToken } from "@/lib/auth";
import { db, schema } from "@/db";

export const metadata = { title: "Connexion" };

async function confirm(form: FormData) {
  "use server";
  const token = String(form.get("token") ?? "");
  const userId = token ? await consumeLoginToken(token) : null;
  if (!userId) redirect("/auth/verifier?erreur=1");
  const [p] = await db.select({ done: schema.profiles.onboardedAt }).from(schema.profiles).where(eq(schema.profiles.userId, userId));
  redirect(p?.done ? "/app" : "/onboarding");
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
          <h1 className="font-display text-2xl text-forest">Lien expiré ou déjà utilisé</h1>
          <p className="mt-2 text-ink/75">Demandez un nouveau lien, il arrive en quelques secondes.</p>
          <a href="/connexion" className="btn-primary mt-6 w-full">Recevoir un nouveau lien</a>
        </div>
      ) : (
        <form action={confirm} className="card">
          <h1 className="font-display text-2xl text-forest">Prêt à vous connecter</h1>
          <p className="mt-2 text-ink/75">Un clic pour ouvrir votre espace GritGrove sur cet appareil.</p>
          <input type="hidden" name="token" value={token} />
          <button type="submit" className="btn-primary mt-6 w-full">Me connecter</button>
        </form>
      )}
    </main>
  );
}
