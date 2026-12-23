import type { Metadata } from "next";
import Link from "next/link";
import { GuideLayout, GuideSection, GuideStep, GuideSteps, Ui } from "@/components/guide-layout";
import { guideAt } from "@/lib/guides";

const guide = guideAt("/guides/importer-historique-strava");

export const metadata: Metadata = {
  title: guide.title,
  description: guide.description,
  alternates: { canonical: guide.href },
  openGraph: { title: guide.title, description: guide.description, url: guide.href, type: "article" },
};

const TRAJET = [
  { t: "Strava", d: "Tu demandes ton archive" },
  { t: "Ta boîte mail", d: "Tu copies le lien reçu" },
  { t: "intervals.icu", d: "Tu colles le lien" },
  { t: "GritGrove", d: "Ton historique apparaît" },
];

export default function ImporterStravaPage() {
  return (
    <GuideLayout title={guide.title} updated={guide.updated}
      intro="Strava te permet de récupérer toutes tes activités dans une seule archive. Tu donnes ensuite le lien de cette archive à intervals.icu, qui charge tout d'un coup. Compte dix minutes de manipulation, plus l'attente de l'email de Strava et de l'import.">
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4 print:grid-cols-4" aria-label="Le trajet de tes données">
        {TRAJET.map((e, i) => (
          <li key={e.t} className="rounded-2xl bg-night p-4 text-white print:p-2.5">
            <span className="title-cd text-xl text-peach">{i + 1}. {e.t}</span>
            <span className="mt-1 block text-sm text-white/80 print:text-[11px]">{e.d}</span>
          </li>
        ))}
      </ol>

      <GuideSection title="Avant de commencer">
        <p>
          <strong>Tu as une montre Garmin ?</strong> Suis plutôt <Link href="/guides/importer-historique-garmin" className="underline">le guide
          Garmin</Link> : tes séances y sont déjà, avec tous les détails, et tu évites l&apos;option payante ci-dessous.
          Pour une Coros ou un Wahoo, commence par <Link href="/guides/importer-historique-coros-wahoo" className="underline">ce guide</Link>.
        </p>
        <p>
          Ce guide-ci sert quand ton historique n&apos;existe que dans Strava. L&apos;import complet de Strava est réservé aux comptes Supporter
          d&apos;intervals.icu, à 4 $ par mois. Relier ta montre et utiliser GritGrove reste possible avec un compte gratuit.
        </p>
      </GuideSection>

      <GuideSection title="1. Demander ton archive à Strava">
        <GuideSteps>
          <GuideStep>Depuis un ordinateur si possible, connecte-toi sur <a href="https://www.strava.com" target="_blank" rel="noopener" className="underline">strava.com</a>. L&apos;export n&apos;existe pas dans l&apos;application mobile.</GuideStep>
          <GuideStep>Passe la souris sur ton nom en haut à droite, choisis <Ui>Paramètres</Ui>, puis <Ui>Mon compte</Ui> dans le menu de gauche.</GuideStep>
          <GuideStep>Dans la partie « Télécharger votre compte », clique sur <Ui>Démarrer</Ui>, puis sur <Ui>Demander le téléchargement</Ui>. Sur cette page, ne touche pas à ce qui concerne la suppression du compte.</GuideStep>
          <GuideStep>Attends l&apos;email de Strava. Il arrive à l&apos;adresse de ton compte Strava, parfois après quelques heures.</GuideStep>
        </GuideSteps>
      </GuideSection>

      <GuideSection title="2. Copier le lien, sans télécharger le fichier">
        <p>
          C&apos;est l&apos;étape où l&apos;on se trompe le plus souvent. intervals.icu ne veut pas du fichier, il veut son adresse. Dans l&apos;email,
          fais un clic droit sur le lien de téléchargement et choisis <Ui>Copier l&apos;adresse du lien</Ui>. Sur téléphone, garde le doigt appuyé
          sur le lien, puis choisis de le copier.
        </p>
      </GuideSection>

      <GuideSection title="3. Coller le lien dans intervals.icu">
        <GuideSteps>
          <GuideStep>Ouvre <a href="https://intervals.icu/settings" target="_blank" rel="noopener" className="underline">les réglages d&apos;intervals.icu</a> et cherche le cadre Strava, dans la partie <Ui>Connections</Ui>.</GuideStep>
          <GuideStep>Clique sur <Ui>Import All Strava Data</Ui> et colle le lien dans la fenêtre qui s&apos;ouvre.</GuideStep>
          <GuideStep>Pour un premier essai, limite les dates aux deux derniers mois. Si le résultat te convient, relance sur toute la période. Pour GritGrove, les deux dernières années suffisent.</GuideStep>
          <GuideStep>Lance l&apos;import. Il peut durer plusieurs heures si tu as beaucoup d&apos;activités. Tu reçois ensuite un email qui détaille ce qui a été importé.</GuideStep>
        </GuideSteps>
      </GuideSection>

      <GuideSection title="4. Vérifier dans GritGrove">
        <p>
          Si ton compte intervals.icu est déjà relié à GritGrove, tu n&apos;as rien d&apos;autre à faire : ouvre l&apos;onglet Progrès, tes anciennes
          séances doivent y être. Les activités déjà venues de Strava sont remplacées par celles de l&apos;archive, et celles déjà reçues de ta
          montre sont conservées.
        </p>
      </GuideSection>

      <GuideSection title="Si ça bloque">
        <ul className="list-disc space-y-2 pl-5 print:space-y-1">
          <li><strong>L&apos;import ne trouve rien.</strong> Certaines messageries modifient les liens des emails. Ouvre l&apos;email dans une autre messagerie, ou demande une nouvelle archive.</li>
          <li><strong>Le lien ne marche plus.</strong> Il expire au bout de 7 jours. Refais une demande chez Strava pour en recevoir un nouveau.</li>
          <li><strong>L&apos;archive est trop lourde.</strong> Au-delà d&apos;environ 8 Go, intervals.icu la refuse. Passe alors par l&apos;ajout à la main, décrit plus bas.</li>
          <li><strong>Tu vois des doublons.</strong> Dans la liste d&apos;activités d&apos;intervals.icu, affiche la colonne Source et supprime la copie en trop.</li>
          <li><strong>Tu ne veux pas payer.</strong> Télécharge l&apos;archive, décompresse-la, puis ajoute à la main dans intervals.icu les fichiers de tes dernières semaines, par lots de 10 à 20.</li>
        </ul>
      </GuideSection>

      <GuideSection title="Pourquoi la connexion Strava classique ne suffit pas">
        <p>
          Strava interdit à intervals.icu de transmettre à d&apos;autres applications les activités reçues par sa connexion automatique. Elles
          s&apos;affichent dans intervals.icu, mais GritGrove ne peut pas les lire. Une archive que tu as demandée toi-même n&apos;est pas soumise
          à cette limite.
        </p>
        <p>
          L&apos;import règle le passé, pas la suite. Pour tes prochaines séances, relie ta montre directement à intervals.icu.
        </p>
        <p>
          Garde le lien de l&apos;archive pour toi : il donne accès à toutes tes données Strava. GritGrove ne te le demandera jamais.
        </p>
      </GuideSection>
    </GuideLayout>
  );
}
