import { LegalLayout } from "@/components/legal-layout";

export const metadata = { title: "Politique de confidentialité" };

export default function Page() {
  const contact = process.env.LEGAL_CONTACT_EMAIL ?? "[EMAIL DE CONTACT À COMPLÉTER]";
  return (
    <LegalLayout title="Politique de confidentialité" updated="28 décembre 2026">
      <p>Cette page explique quelles données GritGrove utilise, pourquoi, où elles sont stockées et comment exercer vos droits.</p>

      <h2>Responsable du traitement</h2>
      <p>{process.env.LEGAL_EDITOR_NAME ?? "[NOM DE L'ÉDITEUR À COMPLÉTER]"}, joignable à {contact}.</p>

      <h2>Données traitées</h2>
      <ul>
        <li>Compte : adresse email, date d&apos;inscription et, si vous en choisissez un, votre mot de passe sous forme d&apos;empreinte (scrypt) : nous ne connaissons jamais le mot de passe lui-même. Si vous vous connectez avec Google, nous recevons de Google votre adresse email, l&apos;indication qu&apos;elle est vérifiée et un identifiant de compte Google ; nous ne gardons ni votre nom ni votre photo, et n&apos;accédons à aucune autre donnée de votre compte Google. Pour bloquer les tentatives répétées, nous comptons les essais de connexion manqués et les emails de connexion envoyés par adresse (sous forme d&apos;empreinte, gardés 24 heures au plus), et les essais par adresse IP (gardés une heure au plus). Nous ne conservons pas l&apos;adresse IP ni le navigateur avec votre session.</li>
        <li>Profil : prénom (facultatif), sport pratiqué, objectif de course (nom, date, distance ou format, dénivelé, chrono visé), niveau, disponibilités, matériel, contraintes que vous indiquez, notes retenues par le coach.</li>
        <li>Données d&apos;entraînement et de santé lues sur intervals.icu avec votre accord : activités (durée, distance, dénivelé, charge, fréquence cardiaque, puissance), forme (fréquence cardiaque au repos, variabilité cardiaque, sommeil, ressenti), seuils et zones d&apos;entraînement (fréquence cardiaque seuil et maximale, allure seuil, puissance seuil), calendrier. Ces données sont lues au moment où le coach en a besoin et ne sont pas copiées dans notre base.</li>
        <li>Conversation avec le coach, propositions de séances en attente ou validées, et volume d&apos;utilisation du service.</li>
        <li>Ressenti que vous notez après vos séances (effort de 1 à 10, niveau d&apos;énergie), traité comme une donnée de santé avec votre consentement.</li>
        <li>Tests de zones : date prévue, puis seuils retenus (fréquence cardiaque seuil et maximale, allure seuil, puissance seuil), traités comme des données de santé avec votre consentement. Ils servent à éditer votre document « Mes zones ».</li>
        <li>Si vous n&apos;utilisez pas intervals.icu : les séances validées gardées dans GritGrove et celles que vous cochez comme faites (date, durée).</li>
        <li>Avis que vous envoyez pendant la bêta, leur suivi (statut, note interne) et la réponse qui vous est envoyée par email.</li>
        <li>Réponses au questionnaire proposé après deux semaines d&apos;utilisation (trois questions sur votre expérience), ou votre choix de ne pas y répondre.</li>
        <li>Date de votre dernière visite dans l&apos;app et date du dernier email de rappel envoyé, et date de l&apos;email qui vous propose de relier intervals.icu.</li>
        <li>Jeton de connexion intervals.icu et, si vous en ajoutez une, votre clé Anthropic : stockés chiffrés.</li>
      </ul>

      <h2>Finalités et bases légales</h2>
      <ul>
        <li>Fournir le service de coaching (exécution du contrat).</li>
        <li>Analyser vos données de santé et d&apos;entraînement pour construire vos séances : votre consentement explicite, recueilli à l&apos;inscription et retirable à tout moment dans les réglages.</li>
        <li>Vous permettre de vous connecter, vous envoyer les liens de connexion, de confirmation d&apos;adresse et de nouveau mot de passe, et répondre à vos demandes (exécution du contrat).</li>
        <li>Vous envoyer au plus un email de rappel par semaine, le vendredi, si vous n&apos;êtes pas venu dans l&apos;app depuis le vendredi précédent (intérêt légitime à vous accompagner dans votre préparation). Vous pouvez désactiver ces rappels dans les réglages.</li>
        <li>Si votre compte est relié à intervals.icu, vous envoyer le lendemain à 9 h un email qui vous demande votre ressenti sur une séance arrivée de votre montre et pas encore notée dans l&apos;app (même base, désactivable avec les rappels dans les réglages).</li>
        <li>Vous envoyer une seule fois un email qui vous propose de relier intervals.icu, si vous ne l&apos;avez pas fait (intérêt légitime à vous aider à utiliser le service). Il n&apos;est pas envoyé si vous avez désactivé les rappels.</li>
      </ul>
      <p>
        Améliorer le service à partir de vos avis et de vos réponses au questionnaire (intérêt légitime). Un bilan hebdomadaire de l&apos;usage, fait uniquement de
        compteurs et des avis reçus, sans adresse email, sans conversation ni donnée de santé, est adressé chaque lundi à l&apos;éditeur.
      </p>
      <p>Vos données ne sont jamais vendues ni utilisées à des fins publicitaires.</p>

      <h2>Sous-traitants et lieux de traitement</h2>
      <ul>
        <li>Clever Cloud (France) : hébergement de l&apos;application et de la base de données.</li>
        <li>Google (Irlande, groupe américain) : seulement si vous choisissez « Continuer avec Google », pour vérifier votre identité. Google sait alors que vous utilisez GritGrove, selon ses propres règles de confidentialité.</li>
        <li>Brevo (France) : envoi des emails de connexion, de confirmation d&apos;adresse, de nouveau mot de passe, de rappel et de relance.</li>
        <li>
          Anthropic PBC (États-Unis) : le modèle d&apos;IA Claude analyse le résumé de vos données transmis à chaque échange avec le coach. Ce transfert hors
          de l&apos;Union européenne repose sur les garanties prévues par Anthropic (Data Privacy Framework et clauses contractuelles types). Anthropic
          n&apos;utilise pas les données transmises par son API pour entraîner ses modèles.
        </li>
        <li>intervals.icu : service tiers que vous avez choisi et auquel vous nous donnez accès ; ses propres conditions s&apos;appliquent aux données qui y sont stockées.</li>
      </ul>

      <h2>Durées de conservation</h2>
      <ul>
        <li>Compte, profil et conversation : tant que le compte existe. Un compte inactif depuis 24 mois est supprimé après un email d&apos;avertissement.</li>
        <li>Liens de connexion : 20 minutes. Liens de nouveau mot de passe : 1 heure. Liens de confirmation d&apos;adresse : 24 heures. Sessions : 30 jours. Compteurs d&apos;essais par adresse IP : 1 heure. Compteurs d&apos;essais et d&apos;emails par adresse email : 24 heures. Empreinte du mot de passe : tant que le compte existe.</li>
        <li>La suppression du compte efface immédiatement toutes ces données de notre base. Les sauvegardes sont écrasées sous 30 jours.</li>
      </ul>

      <h2>Vos droits</h2>
      <p>
        Vous pouvez accéder à vos données, les rectifier, les exporter (bouton Télécharger mes données), les effacer (bouton Supprimer mon compte), retirer
        votre consentement (bouton Retirer mon accord santé) et vous opposer à un traitement. Pour toute demande : {contact}. Vous pouvez aussi adresser
        une réclamation à la CNIL (cnil.fr).
      </p>

      <h2>Sécurité</h2>
      <p>Connexions chiffrées (HTTPS), secrets chiffrés en base, mots de passe conservés uniquement sous forme d&apos;empreinte, blocage temporaire après 10 essais manqués, déconnexion des autres appareils à chaque changement de mot de passe, accès aux données limité au strict nécessaire.</p>
    </LegalLayout>
  );
}
