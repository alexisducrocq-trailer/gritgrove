import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo, Footer } from "@/components/brand";
import { getCurrentUser } from "@/lib/auth";
import { SignupForm } from "../connexion/form";
import { GoogleButton, OrSeparator } from "@/components/google-button";
import { isGoogleEnabled } from "@/lib/google";

export const metadata = { title: "Créer mon compte" };

export default async function InscriptionPage({ searchParams }: PageProps<"/inscription">) {
  if (await getCurrentUser()) redirect("/app");
  const sp = await searchParams;
  const parcours = sp.parcours === "paris" ? "paris" : sp.parcours === "general" ? "general" : "";
  return (
    <div className="flex min-h-full flex-col">
      <header className="mx-auto w-full max-w-5xl px-4 py-5"><Logo /></header>
      <main className="mx-auto w-full max-w-md flex-1 px-4 py-10">
        <h1 className="font-display text-3xl font-bold text-bark">Bienvenue</h1>
        <p className="mt-2 mb-8 text-ink/75">Pour une première fois, compte une dizaine de minutes en tout : ton email, trois questions, puis le lien avec ta montre.</p>
        {isGoogleEnabled() && (<><GoogleButton parcours={parcours} /><OrSeparator /></>)}
        <SignupForm parcours={parcours} />
        <p className="mt-8 text-sm text-ink/75">
          Déjà un compte ? <Link href={`/connexion${parcours ? `?parcours=${parcours}` : ""}`} className="underline">Me connecter</Link>
        </p>
      </main>
      <Footer />
    </div>
  );
}
