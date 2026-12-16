import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo, Footer } from "@/components/brand";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm, PasswordLoginForm } from "./form";
import { GoogleButton, OrSeparator } from "@/components/google-button";
import { isGoogleEnabled } from "@/lib/google";

export const metadata = { title: "Connexion" };

export default async function ConnexionPage({ searchParams }: PageProps<"/connexion">) {
  if (await getCurrentUser()) redirect("/app");
  const sp = await searchParams;
  const parcours = sp.parcours === "paris" ? "paris" : sp.parcours === "general" ? "general" : "";
  const query = parcours ? `?parcours=${parcours}` : "";
  return (
    <div className="flex min-h-full flex-col">
      <header className="mx-auto w-full max-w-5xl px-4 py-5"><Logo /></header>
      <main className="mx-auto w-full max-w-md flex-1 px-4 py-10">
        <h1 className="font-display text-3xl font-bold text-bark">Bon retour</h1>
        <p className="mt-2 mb-8 text-ink/75">{isGoogleEnabled() ? "Connecte-toi avec ton compte Google, ou avec ton email et ton mot de passe." : "Connecte-toi avec ton email et ton mot de passe."}</p>
        {sp.erreur === "google" && (
          <p role="alert" className="mb-6 rounded-xl bg-peach/30 p-3 text-sm text-rust-dark">La connexion avec Google n&apos;a pas abouti. Réessaie, ou connecte-toi avec ton email.</p>
        )}
        {isGoogleEnabled() && (<><GoogleButton parcours={parcours} /><OrSeparator /></>)}
        <PasswordLoginForm parcours={parcours} />

        <div className="card mt-8 bg-cream">
          <h2 className="font-semibold text-bark">Pas encore de compte ?</h2>
          <p className="mt-1 text-sm text-ink/75">Pour une première fois, compte une dizaine de minutes en tout : ton email, trois questions, puis le lien avec ta montre.</p>
          <Link href={`/inscription${query}`} className="btn-primary mt-3 w-full">Créer mon compte</Link>
        </div>

        <details className="mt-6">
          <summary className="cursor-pointer text-sm font-medium text-bark">Me connecter sans mot de passe, par un lien email</summary>
          <div className="mt-4"><LoginForm parcours={parcours} /></div>
        </details>
      </main>
      <Footer />
    </div>
  );
}
