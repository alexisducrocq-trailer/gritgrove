import type { Metadata } from "next";
import { GuideLayout, GuideSection, GuideStep, GuideSteps, Ui } from "@/components/guide-layout";
import { guideAt } from "@/lib/guides";

const guide = guideAt("/guides/importer-historique-coros-wahoo");

export const metadata: Metadata = {
  title: guide.title,
  description: guide.description,
  alternates: { canonical: guide.href },
  openGraph: { title: guide.title, description: guide.description, url: guide.href, type: "article" },
};

export default function ImporterCorosWahooPage() {
  return (
    <GuideLayout title={guide.title} updated={guide.updated}
      intro="Coros et Wahoo se relient directement à intervals.icu. Pour les anciennes séances, essaie d'abord le téléchargement automatique. S'il ne ramène pas tout, tu peux ajouter tes fichiers toi-même.">
      <GuideSection title="1. Essayer le téléchargement automatique">
        <GuideSteps>
          <GuideStep>Dans <a href="https://intervals.icu/settings" target="_blank" rel="noopener" className="underline">les réglages d&apos;intervals.icu</a>, partie <Ui>Connections</Ui>, connecte Coros ou Wahoo avec le compte qui contient tes séances.</GuideStep>
          <GuideStep>Dans le cadre de ta marque, clique sur <Ui>Download old data</Ui> et choisis les dates.</GuideStep>
          <GuideStep>Commence par un mois. Si les séances arrivent, continue en remontant dans le temps.</GuideStep>
        </GuideSteps>
        <p>Si intervals.icu répond qu&apos;il ne trouve aucune activité, vérifie d&apos;abord que tu as connecté le bon compte.</p>
      </GuideSection>

      <GuideSection title="2. Avec Coros : demander tous tes fichiers">
        <GuideSteps>
          <GuideStep>Sur un ordinateur, connecte-toi au <a href="https://t.coros.com/admin/views/dash-board" target="_blank" rel="noopener" className="underline">Training Hub de Coros</a> et ouvre <Ui>Activity List</Ui>.</GuideStep>
          <GuideStep>À droite, clique sur <Ui>Export Data</Ui>, choisis le format <Ui>.FIT</Ui> et indique ton adresse email.</GuideStep>
          <GuideStep>Quand tu reçois les fichiers, enregistre-les sur ton ordinateur et passe à l&apos;étape 3.</GuideStep>
        </GuideSteps>
      </GuideSection>

      <GuideSection title="2 bis. Avec Wahoo : récupérer les fichiers du compteur">
        <p>
          Nous n&apos;avons pas trouvé d&apos;export complet chez Wahoo. Si le téléchargement automatique ne suffit pas, branche ton compteur à un
          ordinateur et copie les fichiers .fit de tes sorties. Tu ne récupères que celles encore présentes sur l&apos;appareil.
        </p>
      </GuideSection>

      <GuideSection title="3. Déposer les fichiers dans intervals.icu">
        <GuideSteps>
          <GuideStep>Rassemble tes fichiers dans un seul fichier zip, ou garde celui que tu as reçu.</GuideStep>
          <GuideStep>Dans intervals.icu, ouvre le calendrier, en vue calendrier et non en liste, puis clique sur <Ui>Upload</Ui>.</GuideStep>
          <GuideStep>Dépose le zip. S&apos;il est refusé, fais-en plusieurs plus petits, par exemple un par année.</GuideStep>
        </GuideSteps>
      </GuideSection>

      <GuideSection title="4. Vérifier">
        <p>
          Ouvre une ancienne séance dans intervals.icu et contrôle sa date et sa durée. Si une séance apparaît deux fois, affiche la colonne Source
          dans la liste d&apos;activités et supprime la copie en trop. Si tu utilises GritGrove, retrouve ensuite ton historique dans
          l&apos;onglet Progrès.
        </p>
      </GuideSection>
    </GuideLayout>
  );
}
