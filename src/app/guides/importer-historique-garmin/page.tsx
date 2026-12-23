import type { Metadata } from "next";
import Link from "next/link";
import { GuideLayout, GuideSection, GuideStep, GuideSteps, Ui } from "@/components/guide-layout";
import { guideAt } from "@/lib/guides";

const guide = guideAt("/guides/importer-historique-garmin");

export const metadata: Metadata = {
  title: guide.title,
  description: guide.description,
  alternates: { canonical: guide.href },
  openGraph: { title: guide.title, description: guide.description, url: guide.href, type: "article" },
};

export default function ImporterGarminPage() {
  return (
    <GuideLayout title={guide.title} updated={guide.updated}
      intro="Tu as une montre ou un compteur Garmin ? Tes années de séances sont déjà chez Garmin. Tu peux demander une archive complète et la charger en une fois dans intervals.icu, sans passer par Strava.">
      <GuideSection title="Avant de commencer">
        <p>
          Il te faut un compte intervals.icu relié à Garmin. Le compte gratuit convient : dans la grille d&apos;intervals.icu, seul l&apos;import
          complet de Strava est annoncé comme payant.
        </p>
      </GuideSection>

      <GuideSection title="1. Demander ton archive à Garmin">
        <GuideSteps>
          <GuideStep>Ouvre <a href="https://www.garmin.com/en-US/account/datamanagement/exportdata/" target="_blank" rel="noopener" className="underline">la page d&apos;export des données de Garmin</a> et connecte-toi avec ton compte Garmin Connect.</GuideStep>
          <GuideStep>Demande l&apos;export de tes données.</GuideStep>
          <GuideStep>Attends l&apos;email « Action requise : téléchargez vos données ». Il peut mettre plusieurs jours à arriver.</GuideStep>
        </GuideSteps>
        <p><strong>Le lien expire au bout de 3 jours.</strong> Surveille ta boîte mail et fais la suite dès que tu le reçois.</p>
      </GuideSection>

      <GuideSection title="2. Copier le lien, sans télécharger le fichier">
        <p>
          Dans l&apos;email, fais un clic droit sur le bouton <Ui>Télécharger</Ui> et choisis <Ui>Copier l&apos;adresse du lien</Ui>. Sur
          téléphone, garde le doigt appuyé sur le bouton, puis copie le lien.
        </p>
      </GuideSection>

      <GuideSection title="3. Coller le lien dans intervals.icu">
        <GuideSteps>
          <GuideStep>Ouvre <a href="https://intervals.icu/settings" target="_blank" rel="noopener" className="underline">les réglages d&apos;intervals.icu</a> et cherche le cadre Garmin, dans la partie <Ui>Connections</Ui>.</GuideStep>
          <GuideStep>Clique sur <Ui>Import All Garmin Data</Ui> et colle le lien dans le champ <Ui>Link to history file</Ui>.</GuideStep>
          <GuideStep>Lance l&apos;import et laisse-le travailler.</GuideStep>
        </GuideSteps>
      </GuideSection>

      <GuideSection title="4. Vérifier dans GritGrove">
        <p>
          Si ton compte intervals.icu est déjà relié à GritGrove, ouvre l&apos;onglet Progrès : tes anciennes séances doivent y être. Les
          prochaines arriveront toutes seules par la connexion Garmin.
        </p>
      </GuideSection>

      <GuideSection title="Si ça bloque">
        <ul className="list-disc space-y-2 pl-5 print:space-y-1">
          <li><strong>Le lien est refusé.</strong> Il a sans doute expiré. Refais une demande chez Garmin.</li>
          <li><strong>Il manque des séances.</strong> L&apos;archive contient seulement ce qui est dans Garmin Connect. Pour ce qui n&apos;existe que dans Strava, suis <Link href="/guides/importer-historique-strava" className="underline">le guide Strava</Link>.</li>
          <li><strong>Tu vois des doublons.</strong> Dans la liste d&apos;activités d&apos;intervals.icu, affiche la colonne Source et supprime la copie en trop.</li>
        </ul>
        <p>Garde le lien de l&apos;archive pour toi : il donne accès à toutes tes données Garmin. GritGrove ne te le demandera jamais.</p>
      </GuideSection>
    </GuideLayout>
  );
}
