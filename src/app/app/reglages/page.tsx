import Link from "next/link";
import { feelOnly } from "@/lib/zones";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { hasPassword, requireUser } from "@/lib/auth";
import { appSpendUsd, FREE_QUOTA_USD } from "@/lib/coach/billing";
import { AppHeader } from "../nav";
import { AnthropicKeyForm } from "./key-form";
import { PasswordForm } from "./password-form";
import { removeAnthropicKey, disconnectIntervals, withdrawConsent, clearConversation, deleteAccount, signOut, setReminders } from "./actions";

export const metadata = { title: "Réglages" };

export default async function ReglagesPage({ searchParams }: PageProps<"/app/reglages">) {
  const user = await requireUser();
  const sp = await searchParams;
  const [profile] = await db.select({ sport: schema.profiles.sport, equipment: schema.profiles.equipment }).from(schema.profiles).where(eq(schema.profiles.userId, user.id));
  const [conn] = await db.select().from(schema.intervalsConnections).where(eq(schema.intervalsConnections.userId, user.id));
  const [key] = await db.select({ at: schema.userApiKeys.createdAt }).from(schema.userApiKeys).where(eq(schema.userApiKeys.userId, user.id));
  const withPassword = await hasPassword(user.id);
  const spent = await appSpendUsd(user.id);
  const left = Math.max(0, FREE_QUOTA_USD - spent);
  const pct = Math.min(100, Math.round((spent / FREE_QUOTA_USD) * 100));

  return (
    <div className="flex min-h-full flex-col">
      <AppHeader />
      <main className="mx-auto w-full max-w-2xl space-y-5 px-4 py-8">
        <h1 className="title-cd text-[2.6rem]">Moi</h1>
        {sp.retire === "1" && <p className="card bg-cream text-sm">Ton accord est retiré et la connexion intervals.icu supprimée. Le coach ne lit plus tes données.</p>}

        <nav aria-label="Ton espace" className="card divide-y divide-line p-0">
          {[
            { href: "/app/bilan", t: "Mon bilan", d: "Ta régularité, ta condition et le point du coach sur une page" },
            { href: "/app/zones", t: "Mes zones", d: feelOnly(profile?.sport, profile?.equipment?.watch) ? "Tes repères d'effort au ressenti" : "Tes repères de fréquence cardiaque et d'allure" },
            { href: "/faq", t: "Questions fréquentes", d: "Importer ton historique, relier ta montre, tes données" },
            { href: "/app/coach-humain", t: "Coach humain : échanger avec Alexis", d: "Un coach humain pour un doute ou une grosse décision" },
            { href: "/app/avis", t: "Donner mon avis", d: "Ce qui te plaît, ce qui coince" },
          ].map((l) => (
            <Link key={l.href} href={l.href} className="flex items-center justify-between gap-3 px-5 py-4 hover:bg-paper">
              <span><span className="block font-semibold">{l.t}</span><span className="text-sm text-muted">{l.d}</span></span>
              <span aria-hidden="true" className="text-xl text-muted">›</span>
            </Link>
          ))}
        </nav>

        <section className="card">
          <h2 className="font-semibold text-bark">Mon profil</h2>
          <p className="mt-1 text-sm text-ink/70">{user.email}</p>
          <p className="mt-1 text-sm text-ink/70">Objectif, disponibilités, matériel : modifiables à tout moment.</p>
          <Link href="/onboarding" className="btn-ghost mt-3">Modifier mon profil</Link>
        </section>

        <section className="card">
          <h2 className="font-semibold text-bark">Mot de passe</h2>
          <p className="mt-1 text-sm text-ink/70">
            {withPassword
              ? "Tu te connectes avec ton email et ton mot de passe. Le lien par email reste possible en secours."
              : "Tu te connectes aujourd'hui par un lien envoyé par email. Choisis un mot de passe pour te connecter directement."}
          </p>
          <PasswordForm hasPassword={withPassword} />
        </section>

        <section className="card">
          <h2 className="font-semibold text-bark">intervals.icu</h2>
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
          <h2 className="font-semibold text-bark">Utilisation du coach</h2>
          {key ? (
            <>
              <p className="mt-1 text-sm text-ink/70">Le coach utilise ta propre clé Anthropic : les échanges sont facturés sur ton compte Anthropic.</p>
              <form action={removeAnthropicKey} className="mt-3"><button className="btn-ghost">Retirer ma clé</button></form>
            </>
          ) : (
            <>
              <p className="mt-1 text-sm text-ink/70">
                Pendant la bêta, GritGrove t&apos;offre l&apos;équivalent de {FREE_QUOTA_USD} $ d&apos;échanges avec le coach, soit plusieurs semaines d&apos;usage normal.
                Il t&apos;en reste environ <strong>{left.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $</strong>.
              </p>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-bark/10"><div className="h-full bg-rust" style={{ width: `${pct}%` }} /></div>
              <details className="mt-4 text-sm">
                <summary className="cursor-pointer font-medium text-bark">Utiliser ma propre clé Anthropic</summary>
                <p className="mt-2 text-ink/70">
                  Pour continuer au-delà du quota offert. Crée un compte sur console.anthropic.com (distinct d&apos;un abonnement Claude), ajoute un moyen
                  de paiement, puis génère une clé dans API Keys. Elle est stockée chiffrée et ne sert qu&apos;à ton coach.
                </p>
                <AnthropicKeyForm />
              </details>
            </>
          )}
        </section>

        <section className="card">
          <h2 className="font-semibold text-bark">Rappels par email</h2>
          <p className="mt-1 text-sm text-ink/70">
            Si tu n&apos;es pas passé dans l&apos;app de la semaine, le coach t&apos;envoie un petit email le vendredi à 16 h. Et si ta montre envoie une séance que tu n&apos;as pas encore notée, il te demande ton ressenti le lendemain à 9 h.
          </p>
          <form action={setReminders} className="mt-3 flex items-center gap-3">
            <input type="hidden" name="enabled" value={user.remindersEnabled ? "0" : "1"} />
            <span className="text-sm font-medium">{user.remindersEnabled ? "Activé" : "Désactivé"}</span>
            <button className="btn-ghost">{user.remindersEnabled ? "Désactiver" : "Activer"}</button>
          </form>
        </section>

        <section className="card">
          <h2 className="font-semibold text-bark">Mes données</h2>
          <p className="mt-1 text-sm text-ink/70">Tes données sont hébergées en France. Tu peux les récupérer ou les supprimer quand tu veux.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a href="/api/export" className="btn-ghost">Télécharger mes données</a>
            <form action={clearConversation}><button className="btn-ghost">Effacer la conversation</button></form>
            <form action={withdrawConsent}><button className="btn-ghost">Retirer mon accord santé</button></form>
          </div>
          <form action={deleteAccount} className="mt-5 border-t border-bark/10 pt-4">
            <p className="text-sm text-ink/70">
              Supprimer mon compte efface immédiatement et définitivement mon profil, ma conversation et mes connexions. Les séances déjà écrites dans
              intervals.icu y restent. Tape SUPPRIMER pour confirmer.
            </p>
            {sp.suppression === "1" && <p className="mt-2 text-sm text-rust-dark">Tape SUPPRIMER pour confirmer.</p>}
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
