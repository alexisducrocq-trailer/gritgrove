import type { Metadata } from "next";
import Link from "next/link";
import { GuideLayout, GuideSection } from "@/components/guide-layout";
import { HistoryToggles } from "@/components/history-toggles";
import { guideAt } from "@/lib/guides";

const guide = guideAt("/guides/importer-son-historique");

export const metadata: Metadata = {
  title: guide.title,
  description: guide.description,
  alternates: { canonical: guide.href },
  openGraph: { title: guide.title, description: guide.description, url: guide.href, type: "article" },
};

const RECAP = [
  { m: "Garmin", d: "Archive complète, lien à coller", s: "Refaire une demande si le lien a expiré (3 jours)" },
  { m: "Coros", d: "« Download old data », mois par mois", s: "Export de tous les fichiers par email" },
  { m: "Wahoo", d: "« Download old data », par dates", s: "Fichiers encore présents sur le compteur" },
];

export default function ImporterHistoriquePage() {
  return (
    <GuideLayout title={guide.title} updated={guide.updated}
      intro="Relier ta montre ou ton compteur fait surtout venir les nouvelles séances. Pour récupérer les anciennes, la marche à suivre dépend de la marque. Tout passe par intervals.icu, le service qui fait le lien entre tes appareils et ton coach.">
      <GuideSection title="En un coup d'œil">
        <dl className="grid gap-3 sm:grid-cols-3 print:grid-cols-3 print:gap-2">
          {RECAP.map((r) => (
            <div key={r.m} className="rounded-2xl bg-night p-4 text-white print:p-3">
              <dt className="title-cd text-2xl text-peach print:text-xl">{r.m}</dt>
              <dd className="mt-1.5 text-sm print:text-[11px]">{r.d}</dd>
              <dd className="mt-2 text-sm text-white/70 print:text-[11px]">Si ça ne suffit pas : {r.s.charAt(0).toLowerCase() + r.s.slice(1)}.</dd>
            </div>
          ))}
        </dl>
      </GuideSection>

      <section>
        <h2 className="title-cd text-3xl text-bark print:text-2xl">Étape par étape</h2>
        <div className="mt-3 print:mt-1.5"><HistoryToggles /></div>
      </section>

      <GuideSection title="Une fois l'import terminé">
        <p>
          Ouvre une ancienne séance dans intervals.icu et contrôle sa date et sa durée. Si une séance apparaît deux fois, affiche la colonne Source
          dans la liste d&apos;activités et supprime la copie en trop. Dans GritGrove, ton historique se retrouve dans l&apos;onglet Progrès.
        </p>
        <p>
          Tes séances n&apos;existent que dans Strava ? Suis <Link href="/guides/importer-historique-strava" className="underline">le guide
          Strava</Link>. Son import complet demande un compte intervals.icu payant.
        </p>
      </GuideSection>
    </GuideLayout>
  );
}
