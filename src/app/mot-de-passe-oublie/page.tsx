import Link from "next/link";
import { Logo, Footer } from "@/components/brand";
import { ForgotForm } from "../connexion/form";

export const metadata = { title: "Mot de passe oublié" };

export default function MotDePasseOubliePage() {
  return (
    <div className="flex min-h-full flex-col">
      <header className="mx-auto w-full max-w-5xl px-4 py-5"><Logo /></header>
      <main className="mx-auto w-full max-w-md flex-1 px-4 py-10">
        <h1 className="font-display text-3xl font-bold text-bark">Mot de passe oublié</h1>
        <p className="mt-2 mb-8 text-ink/75">
          Donne ton email : on t&apos;envoie un lien pour choisir un nouveau mot de passe. C&apos;est aussi le chemin si tu te connectais jusqu&apos;ici par lien email et que tu veux un mot de passe.
        </p>
        <ForgotForm />
        <p className="mt-8 text-sm"><Link href="/connexion" className="text-ink/70 underline">Retour à la connexion</Link></p>
      </main>
      <Footer />
    </div>
  );
}
