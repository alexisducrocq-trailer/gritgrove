import { redirect } from "next/navigation";
import { Logo, Footer } from "@/components/brand";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "./form";

export const metadata = { title: "Connexion" };

export default async function ConnexionPage() {
  if (await getCurrentUser()) redirect("/app");
  return (
    <div className="flex min-h-full flex-col">
      <header className="mx-auto w-full max-w-5xl px-4 py-5"><Logo /></header>
      <main className="mx-auto w-full max-w-md flex-1 px-4 py-10">
        <h1 className="font-display text-3xl font-bold text-forest">Bienvenue</h1>
        <p className="mt-2 mb-8 text-ink/75">Connexion ou création de compte, c&apos;est le même chemin.</p>
        <LoginForm />
      </main>
      <Footer />
    </div>
  );
}
