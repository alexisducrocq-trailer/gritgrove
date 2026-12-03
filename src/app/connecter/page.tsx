import { eq } from "drizzle-orm";
import { Logo } from "@/components/brand";
import { requireUser } from "@/lib/auth";
import { db, schema } from "@/db";
import { KeyForm } from "./key-form";

export const metadata = { title: "Relier intervals.icu" };

const ERRORS: Record<string, string> = {
  refus: "La connexion a été annulée ou n'a pas abouti. Vous pouvez réessayer.",
  echange: "intervals.icu n'a pas confirmé la connexion. Réessayez dans un instant, ou utilisez la clé API plus bas.",
};

export default async function ConnecterPage({ searchParams }: PageProps<"/connecter">) {
  const user = await requireUser();
  const sp = await searchParams;
  const [p] = await db.select().from(schema.profiles).where(eq(schema.profiles.userId, user.id));
  const [conn] = await db.select().from(schema.intervalsConnections).where(eq(schema.intervalsConnections.userId, user.id));
  const oauthReady = Boolean(process.env.INTERVALS_CLIENT_ID);
  const watch = p?.equipment?.watch ?? "montre";
  const err = typeof sp.erreur === "string" ? ERRORS[sp.erreur] : undefined;

  return (
    <div className="min-h-full">
      <header className="mx-auto w-full max-w-xl px-4 py-5"><Logo href="/app" /></header>
      <main className="mx-auto w-full max-w-xl space-y-6 px-4 pb-16">
        <div>
          <h1 className="font-display text-3xl font-bold text-forest">Reliez vos séances</h1>
          <p className="mt-2 text-ink/75">
            GritGrove lit vos entraînements sur intervals.icu, un service gratuit qui rassemble les données de votre montre ou de Strava.
            C&apos;est aussi par là que vos séances partent vers votre montre.
          </p>
        </div>

        {conn?.status === "expired" && (
          <p className="card border-rust/30 bg-cream text-sm">Votre connexion a expiré. Reconnectez-vous ci-dessous, vos réglages sont conservés.</p>
        )}
        {err && <p className="card border-rust/30 bg-cream text-sm">{err}</p>}

        <ol className="space-y-4">
          <li className="card">
            <h2 className="font-semibold text-forest">1. Créez votre compte intervals.icu</h2>
            <p className="mt-1 text-sm text-ink/75">
              Si vous n&apos;en avez pas encore, inscrivez-vous sur <a href="https://intervals.icu" target="_blank" rel="noopener" className="underline">intervals.icu</a>.
              C&apos;est gratuit et ça prend une minute. Revenez ensuite sur cette page.
            </p>
          </li>
          <li className="card">
            <h2 className="font-semibold text-forest">2. Reliez votre {watch === "montre" ? "montre" : "application"}</h2>
            {watch === "montre" ? (
              <p className="mt-1 text-sm text-ink/75">
                Dans intervals.icu, ouvrez Settings puis la section Connections, et connectez la marque de votre montre (Garmin, Coros, Suunto, Polar,
                Wahoo...). Pour Garmin, activez aussi l&apos;envoi des entraînements planifiés : c&apos;est ce qui fera apparaître les séances du coach sur
                votre montre. L&apos;historique récent est importé automatiquement.
              </p>
            ) : (
              <p className="mt-1 text-sm text-ink/75">
                Enregistrez vos sorties avec l&apos;application Strava sur votre téléphone (gratuite). Dans intervals.icu, ouvrez Settings, section
                Connections, et connectez Strava. Vos séances apparaîtront dans intervals.icu quelques minutes après chaque sortie.
                {watch === "aucun" && " Pas de téléphone sur vous en courant ? Le coach décrira les séances en minutes et en sensations, vous les noterez à la main dans intervals.icu."}
              </p>
            )}
          </li>
          <li className="card">
            <h2 className="font-semibold text-forest">3. Autorisez GritGrove</h2>
            {oauthReady ? (
              <>
                <p className="mt-1 text-sm text-ink/75">
                  Vous serez redirigé vers intervals.icu pour accepter. GritGrove pourra lire vos activités et votre forme, et écrire des séances dans
                  votre calendrier. Vous pourrez retirer cet accès à tout moment.
                </p>
                <a href="/api/intervals/authorize" className="btn-primary mt-4 w-full">Connecter intervals.icu</a>
              </>
            ) : (
              <p className="mt-1 text-sm text-ink/75">La connexion en un clic arrive très bientôt. En attendant, utilisez la clé API ci-dessous.</p>
            )}
            <details className="mt-4 text-sm" open={!oauthReady}>
              <summary className="cursor-pointer font-medium text-forest">Se connecter avec une clé API</summary>
              <p className="mt-2 text-ink/75">
                Dans intervals.icu, ouvrez Settings, descendez jusqu&apos;à Developer Settings et cliquez sur API Key pour l&apos;afficher. Votre identifiant
                athlète (format i123456) est indiqué juste au-dessus. Copiez les deux ici.
              </p>
              <KeyForm />
            </details>
          </li>
        </ol>
        <p className="text-center text-sm"><a href="/app" className="text-ink/60 underline">Plus tard, je veux d&apos;abord voir l&apos;app</a></p>
      </main>
    </div>
  );
}
