import type { Metadata } from "next";
import Link from "next/link";
import { GuideLayout, GuideSection, GuideStep, GuideSteps, Ui } from "@/components/guide-layout";
import { guideAt } from "@/lib/guides";

const guide = guideAt("/guides/relier-ses-services");

export const metadata: Metadata = {
  title: guide.title,
  description: guide.description,
  alternates: { canonical: guide.href },
  openGraph: { title: guide.title, description: guide.description, url: guide.href, type: "article" },
};

export default function RelierServicesPage() {
  return (
    <GuideLayout title={guide.title} updated={guide.updated}
      intro="Montre, Strava, intervals.icu, coach : plus tu relies de services, plus une séance risque de se perdre ou d'apparaître deux fois. Ces quelques réflexes évitent la plupart des problèmes, que tu utilises GritGrove ou non.">
      <GuideSection title="Relie ta montre à la source">
        <p>
          Dans intervals.icu, ouvre <Ui>Settings</Ui>, partie <Ui>Connections</Ui>, et connecte la marque de ta montre (Garmin, Coros, Suunto,
          Polar, Wahoo). Ne compte pas sur Strava pour faire le relais : ses règles interdisent à intervals.icu de transmettre
          tes activités à d&apos;autres applications, et une partie du détail se perd en route.
        </p>
        <p>
          Tu peux garder Strava connecté pour tes amis et tes segments. Quand la même séance arrive aussi de ta montre, intervals.icu garde
          l&apos;original et retire la copie de Strava.
        </p>
      </GuideSection>

      <GuideSection title="Avec Garmin, active l'envoi des séances">
        <p>
          La connexion Garmin fonctionne dans les deux sens. Autorise aussi l&apos;envoi des entraînements planifiés : sans cela, tes sorties
          remontent, mais les séances prévues n&apos;arrivent pas sur ta montre.
        </p>
      </GuideSection>

      <GuideSection title="Récupère ton passé en une fois">
        <p>Une connexion récupère surtout les nouvelles séances. Pour les anciennes, demande une archive au service qui les détient :</p>
        <GuideSteps>
          <GuideStep><strong>Garmin :</strong> demande l&apos;archive de ton compte, puis colle le lien reçu dans <Ui>Import All Garmin Data</Ui>, dans les réglages d&apos;intervals.icu. Ce lien expire au bout de 3 jours. Les étapes sont dans <Link href="/guides/importer-historique-garmin" className="underline">le guide pour importer son historique Garmin</Link>.</GuideStep>
          <GuideStep><strong>Coros et Wahoo :</strong> la marche à suivre est dans <Link href="/guides/importer-historique-coros-wahoo" className="underline">le guide Coros et Wahoo</Link>.</GuideStep>
          <GuideStep><strong>Strava :</strong> le principe est le même, avec un compte intervals.icu Supporter. Tout est détaillé dans <Link href="/guides/importer-historique-strava" className="underline">le guide pour importer son historique Strava</Link>.</GuideStep>
        </GuideSteps>
        <p>Si tu as les deux, commence par la montre : ses fichiers sont les plus complets.</p>
      </GuideSection>

      <GuideSection title="Vérifie après ta prochaine sortie">
        <p>
          Une fois tout relié, contrôle une seule séance : elle doit apparaître dans intervals.icu, une seule fois, avec la bonne durée. Si elle
          est en double, affiche la colonne Source dans la liste d&apos;activités et supprime la copie en trop.
        </p>
        <p>
          Ouvre aussi intervals.icu de temps en temps. Avec un compte gratuit, la synchronisation peut se mettre en veille si tu n&apos;y passes
          pas pendant une longue période.
        </p>
      </GuideSection>

      <GuideSection title="Garde la main sur tes données">
        <ul className="list-disc space-y-2 pl-5 print:space-y-1">
          <li>Le lien d&apos;une archive donne accès à toutes tes données. Ne l&apos;envoie à personne, même pour te faire aider.</li>
          <li>Avant de déconnecter Strava d&apos;intervals.icu, sache que les activités venues de cette connexion y seront effacées. Celles importées par archive restent.</li>
          <li>Fais le tri une fois par an dans les applications autorisées de tes comptes Strava et Garmin, et retire celles que tu n&apos;utilises plus.</li>
        </ul>
      </GuideSection>

      <GuideSection title="Tu cours avec ton téléphone ?">
        <p>
          Les sorties enregistrées avec l&apos;application Strava restent invisibles pour les coachs reliés à intervals.icu. Dans GritGrove, tu peux
          suivre ton plan sans rien relier : tu coches chaque séance une fois faite.
        </p>
      </GuideSection>
    </GuideLayout>
  );
}
