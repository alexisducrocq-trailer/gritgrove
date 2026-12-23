import { eq } from "drizzle-orm";
import { Logo } from "@/components/brand";
import { requireUser } from "@/lib/auth";
import { db, schema } from "@/db";
import { KeyForm } from "./key-form";

export const metadata = { title: "Relier intervals.icu" };

const ERRORS: Record<string, string> = {
  refus: "La connexion a été annulée ou n'a pas abouti. Tu peux réessayer.",
  echange: "intervals.icu n'a pas confirmé la connexion. Réessaie dans un instant, ou utilise la clé API plus bas.",
};

export default async function ConnecterPage({ searchParams }: PageProps<"/connecter">) {
  const user = await requireUser();
  const sp = await searchParams;
  const [p] = await db.select().from(schema.profiles).where(eq(schema.profiles.userId, user.id));
  const [conn] = await db.select().from(schema.intervalsConnections).where(eq(schema.intervalsConnections.userId, user.id));
  // Le Client ID intervals.icu est un nombre : sinon on propose la clé API plutôt qu'une page d'erreur.
  const oauthReady = /^\d+$/.test(process.env.INTERVALS_CLIENT_ID ?? "");
  if (process.env.INTERVALS_CLIENT_ID && !oauthReady) console.error("[intervals] INTERVALS_CLIENT_ID doit être un nombre : vérifier la variable d'environnement.");
  const watch = p?.equipment?.watch ?? "montre";
  const err = typeof sp.erreur === "string" ? ERRORS[sp.erreur] : undefined;

  return (
    <div className="min-h-full">
      <header className="mx-auto w-full max-w-xl px-4 py-5"><Logo href="/app" /></header>
      <main className="mx-auto w-full max-w-xl space-y-6 px-4 pb-16">
        <div>
          <h1 className="font-display text-3xl font-bold text-bark">Relie tes séances</h1>
          <p className="mt-2 text-ink/75">Dernière étape, compte environ 5 minutes. Tu ne la fais qu&apos;une fois.</p>
        </div>

        <div className="card bg-cream text-sm text-ink/85">
          <p className="font-semibold text-bark">Pourquoi un compte intervals.icu ?</p>
          <p className="mt-1">
            C&apos;est normal et nécessaire. intervals.icu est un service gratuit, utilisé par de nombreux coachs et sportifs, qui fait le lien avec
            ta montre. Il fait deux choses pour toi : il récupère tes séances réalisées pour que le coach les analyse, et il envoie sur ta
            montre les séances que tu valides. GritGrove ne se branche pas directement sur Garmin ou Strava, il passe par lui.
          </p>
        </div>

        {conn?.status === "expired" && (
          <p className="card border-rust/30 bg-cream text-sm">Ta connexion a expiré. Reconnecte-toi ci-dessous, tes réglages sont conservés.</p>
        )}
        {err && <p className="card border-rust/30 bg-cream text-sm">{err}</p>}

        <ol className="space-y-4">
          <li className="card">
            <h2 className="font-semibold text-bark">1. Crée ton compte intervals.icu</h2>
            <p className="mt-1 text-sm text-ink/75">
              Si tu n&apos;en as pas encore, inscris-toi sur <a href="https://intervals.icu" target="_blank" rel="noopener" className="underline">intervals.icu</a>.
              C&apos;est gratuit, un email et un mot de passe suffisent. Garde cette page ouverte et reviens-y ensuite.
            </p>
          </li>
          <li className="card">
            <h2 className="font-semibold text-bark">2. Relie ta {watch === "montre" ? "montre" : "application"}</h2>
            {watch === "montre" ? (
              <p className="mt-1 text-sm text-ink/75">
                Dans intervals.icu, ouvre Settings puis la section Connections, et connecte la marque de ta montre (Garmin, Coros, Suunto, Polar,
                Wahoo...). Pour Garmin, active aussi l&apos;envoi des entraînements planifiés : c&apos;est ce qui fera apparaître les séances du coach sur
                ta montre.
              </p>
            ) : (
              <p className="mt-1 text-sm text-ink/75">
                Si tu as une montre, connecte sa marque dans intervals.icu (Settings, section Connections). Sinon, rien à relier : tu coches tes
                séances dans GritGrove une fois faites. Les sorties enregistrées avec l&apos;application Strava ne peuvent pas nous parvenir, car
                Strava interdit à intervals.icu de les transmettre à d&apos;autres applications.
              </p>
            )}
            <p className="mt-2 text-sm text-ink/75">
              Tu veux récupérer tes anciennes séances ? Un guide pour <a href="/guides/importer-historique-garmin" target="_blank" rel="noopener" className="underline">Garmin</a>, un pour <a href="/guides/importer-historique-coros-wahoo" target="_blank" rel="noopener" className="underline">Coros et Wahoo</a>, un autre pour <a href="/guides/importer-historique-strava" target="_blank" rel="noopener" className="underline">Strava</a>.
            </p>
          </li>
          <li className="card">
            <h2 className="font-semibold text-bark">3. Autorise GritGrove</h2>
            {oauthReady ? (
              <>
                <p className="mt-1 text-sm text-ink/75">
                  En cliquant ci-dessous, tu arrives sur intervals.icu, qui te demande si tu autorises GritGrove. Les bonnes cases sont déjà
                  cochées : laisse-les telles quelles. La plus importante est sur la ligne Calendrier, où « Lire » et « Mettre à jour » doivent être
                  cochées toutes les deux : sans « Mettre à jour », le coach ne pourra pas envoyer ni ajuster tes séances. Appuie ensuite sur OK, et
                  tu reviens ici automatiquement.
                </p>
                <p className="mt-2 text-sm text-ink/75">
                  GritGrove lit tes activités et ta forme, et n&apos;écrit dans ton calendrier que les séances que tu as validées. Tu peux retirer cet
                  accès à tout moment.
                </p>
                <a href="/api/intervals/authorize" className="btn-primary mt-4 w-full">Connecter intervals.icu</a>
              </>
            ) : (
              <p className="mt-1 text-sm text-ink/75">La connexion en un clic arrive très bientôt. En attendant, utilise la clé API ci-dessous.</p>
            )}
            <details className="mt-4 text-sm" open={!oauthReady}>
              <summary className="cursor-pointer font-medium text-bark">Se connecter avec une clé API</summary>
              <p className="mt-2 text-ink/75">
                Dans intervals.icu, ouvre Settings, descends jusqu&apos;à Developer Settings et clique sur API Key pour l&apos;afficher. Ton identifiant
                athlète (format i123456) est indiqué juste au-dessus. Copie les deux ici.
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
