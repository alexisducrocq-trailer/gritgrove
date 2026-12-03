import Link from "next/link";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { appSpendUsd, FREE_QUOTA_USD } from "@/lib/coach/billing";
import { AppHeader } from "../nav";
import { AnthropicKeyForm } from "./key-form";
import { removeAnthropicKey, disconnectIntervals, withdrawConsent, clearConversation, deleteAccount, signOut } from "./actions";

export const metadata = { title: "Réglages" };

export default async function ReglagesPage({ searchParams }: PageProps<"/app/reglages">) {
  const user = await requireUser();
  const sp = await searchParams;
  const [conn] = await db.select().from(schema.intervalsConnections).where(eq(schema.intervalsConnections.userId, user.id));
  const [key] = await db.select({ at: schema.userApiKeys.createdAt }).from(schema.userApiKeys).where(eq(schema.userApiKeys.userId, user.id));
  const spent = await appSpendUsd(user.id);
  const left = Math.max(0, FREE_QUOTA_USD - spent);
  const pct = Math.min(100, Math.round((spent / FREE_QUOTA_USD) * 100));

  return (
    <div className="flex min-h-full flex-col">
      <AppHeader />
      <main className="mx-auto w-full max-w-2xl space-y-5 px-4 py-8">
        <h1 className="font-display text-3xl font-bold text-forest">Réglages</h1>
        {sp.retire === "1" && <p className="card bg-cream text-sm">Votre accord est retiré et la connexion intervals.icu supprimée. Le coach ne lit plus vos données.</p>}

        <section className="card">
          <h2 className="font-semibold text-forest">Mon profil</h2>
          <p className="mt-1 text-sm text-ink/70">{user.email}</p>
          <p className="mt-1 text-sm text-ink/70">Objectif, disponibilités, matériel : modifiables à tout moment.</p>
          <Link href="/onboarding" className="btn-ghost mt-3">Modifier mon profil</Link>
        </section>

        <section className="card">
          <h2 className="font-semibold text-forest">intervals.icu</h2>
          {conn ? (
            <>
              <p className="mt-1 text-sm text-ink/70">
                {conn.status === "ok" ? "Connecté" : "Connexion expirée"}{conn.athleteName ? ` en tant que ${conn.athleteName}` : ""} ({conn.method === "oauth" ? "connexion autorisée" : "clé API"}).
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link href="/connecter" className="btn-ghost">Reconnecter</Link>
                <form action={disconnectIntervals}><button className="btn-ghost">Déconnecter</button></form>
              </div>
            </>
          ) : (
            <><p className="mt-1 text-sm text-ink/70">Non relié.</p><Link href="/connecter" className="btn-primary mt-3">Relier intervals.icu</Link></>
          )}
        </section>

        <section className="card">
          <h2 className="font-semibold text-forest">Utilisation du coach</h2>
          {key ? (
            <>
              <p className="mt-1 text-sm text-ink/70">Le coach utilise votre propre clé Anthropic : les échanges sont facturés sur votre compte Anthropic.</p>
              <form action={removeAnthropicKey} className="mt-3"><button className="btn-ghost">Retirer ma clé</button></form>
            </>
          ) : (
            <>
              <p className="mt-1 text-sm text-ink/70">
                Pendant la bêta, GritGrove vous offre l&apos;équivalent de {FREE_QUOTA_USD} $ d&apos;échanges avec le coach, soit plusieurs semaines d&apos;usage normal.
                Il vous en reste environ <strong>{left.toFixed(2)} $</strong>.
              </p>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-forest/10"><div className="h-full bg-rust" style={{ width: `${pct}%` }} /></div>
              <details className="mt-4 text-sm">
                <summary className="cursor-pointer font-medium text-forest">Utiliser ma propre clé Anthropic</summary>
                <p className="mt-2 text-ink/70">
                  Pour continuer au-delà du quota offert. Créez un compte sur console.anthropic.com (distinct d&apos;un abonnement Claude), ajoutez un moyen
                  de paiement, puis générez une clé dans API Keys. Elle est stockée chiffrée et ne sert qu&apos;à votre coach.
                </p>
                <AnthropicKeyForm />
              </details>
            </>
          )}
        </section>

        <section className="card">
          <h2 className="font-semibold text-forest">Mes données</h2>
          <p className="mt-1 text-sm text-ink/70">Vos données sont hébergées en France. Vous pouvez les récupérer ou les supprimer quand vous voulez.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a href="/api/export" className="btn-ghost">Télécharger mes données</a>
            <form action={clearConversation}><button className="btn-ghost">Effacer la conversation</button></form>
            <form action={withdrawConsent}><button className="btn-ghost">Retirer mon accord santé</button></form>
          </div>
          <form action={deleteAccount} className="mt-5 border-t border-forest/10 pt-4">
            <p className="text-sm text-ink/70">
              Supprimer mon compte efface immédiatement et définitivement mon profil, ma conversation et mes connexions. Les séances déjà écrites dans
              intervals.icu y restent. Tapez SUPPRIMER pour confirmer.
            </p>
            {sp.suppression === "1" && <p className="mt-2 text-sm text-rust-dark">Tapez SUPPRIMER pour confirmer.</p>}
            <div className="mt-2 flex gap-2">
              <input name="confirm" className="input" aria-label="Confirmation" />
              <button className="btn shrink-0 bg-rust-dark text-white">Supprimer</button>
            </div>
          </form>
        </section>

        <form action={signOut}><button className="text-sm text-ink/60 underline">Se déconnecter</button></form>
      </main>
    </div>
  );
}
