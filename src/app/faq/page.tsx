import type { Metadata } from "next";
import Link from "next/link";
import { Logo, Footer } from "@/components/brand";
import { HistoryToggles } from "@/components/history-toggles";
import { Toggle } from "@/components/toggle";

const description = "Relier ta montre, importer ton historique Garmin, Coros ou Wahoo, comprendre intervals.icu : les réponses aux questions les plus courantes.";

export const metadata: Metadata = { title: "Questions fréquentes", description, alternates: { canonical: "/faq" } };

export default function FaqPage() {
  return (
    <div className="flex min-h-full flex-col">
      <header className="mx-auto w-full max-w-3xl px-4 py-5"><Logo /></header>
      <main className="mx-auto w-full max-w-3xl flex-1 space-y-10 px-4 pb-16">
        <h1 className="title-cd text-5xl">Questions fréquentes</h1>

        <section>
          <h2 className="title-cd text-3xl text-bark">Importer mon historique</h2>
          <p className="mt-2 mb-4 text-ink/80">Choisis ta marque pour voir les étapes. Tout se passe dans intervals.icu, GritGrove lit ensuite tes séances.</p>
          <HistoryToggles />
          <div className="mt-3">
            <Toggle id="strava" title="Strava" hint="Seulement si tes séances ne sont nulle part ailleurs">
              <p>
                L&apos;import complet passe par une archive à demander à Strava, et par un compte intervals.icu payant (4 $ par mois). Les étapes
                sont dans <Link href="/guides/importer-historique-strava" className="underline">le guide Strava</Link>.
              </p>
            </Toggle>
          </div>
          <p className="mt-4 text-sm text-muted">
            Pour l&apos;imprimer ou l&apos;envoyer : <Link href="/guides/importer-son-historique" className="underline">le récap Garmin, Coros et Wahoo</Link>.
          </p>
        </section>

        <section>
          <h2 className="title-cd text-3xl text-bark">Relier mes appareils</h2>
          <div className="mt-4 space-y-3">
            <Toggle title="Pourquoi faut-il un compte intervals.icu ?">
              <p>
                intervals.icu est un service gratuit qui fait le lien avec ta montre. Il récupère tes séances réalisées pour que le coach les
                analyse, et envoie sur ta montre celles que tu valides. GritGrove ne se branche pas directement sur Garmin, Coros ou Wahoo.
              </p>
            </Toggle>
            <Toggle title="Mes séances Strava n'apparaissent pas, pourquoi ?">
              <p>
                Strava interdit à intervals.icu de transmettre à d&apos;autres applications les séances reçues par sa connexion. Relie plutôt ta
                montre directement : <Link href="/guides/relier-ses-services" className="underline">le guide pour relier ses services</Link> explique comment.
              </p>
            </Toggle>
            <Toggle title="Puis-je utiliser GritGrove sans montre ?">
              <p>Oui. Le détail de chaque séance s&apos;affiche dans l&apos;app, tu la fais à ton rythme, puis tu cliques sur « Je l&apos;ai faite ».</p>
            </Toggle>
          </div>
        </section>

        <section>
          <h2 className="title-cd text-3xl text-bark">GritGrove</h2>
          <div className="mt-4 space-y-3">
            <Toggle title="Est-ce que c'est gratuit ?">
              <p>Oui, pendant la bêta, et sans carte bancaire. Les échanges avec le coach sont offerts dans la limite d&apos;un quota, visible dans tes réglages.</p>
            </Toggle>
            <Toggle title="Où sont mes données ?">
              <p>
                Elles sont hébergées en France. Quand tu écris au coach, un résumé est transmis au modèle d&apos;IA Claude, de la société américaine
                Anthropic. Tu peux télécharger ou supprimer tes données depuis tes réglages. Le détail est dans <Link href="/confidentialite" className="underline">la politique de confidentialité</Link>.
              </p>
            </Toggle>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
