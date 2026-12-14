import { LegalLayout } from "@/components/legal-layout";

export const metadata = { title: "Conditions d'utilisation" };

export default function Page() {
  return (
    <LegalLayout title="Conditions générales d'utilisation" updated="3 décembre 2026">
      <h2>Objet</h2>
      <p>GritGrove propose un coach d&apos;entraînement d&apos;endurance automatisé qui s&apos;appuie sur vos données intervals.icu pour planifier et ajuster vos séances.</p>
      <h2>Version bêta</h2>
      <p>
        Le service est en cours de développement. Il est fourni gratuitement, dans la limite d&apos;un quota d&apos;utilisation offert, sans garantie de
        disponibilité ni de continuité. Des fonctions peuvent changer ou disparaître. Au-delà du quota, vous pouvez utiliser votre propre clé Anthropic,
        facturée directement par Anthropic.
      </p>
      <h2>Pas un avis médical</h2>
      <p>
        Les conseils du coach sont générés automatiquement et peuvent comporter des erreurs. Ils ne remplacent ni un avis médical ni un entraîneur diplômé.
        Consultez un médecin avant de commencer ou de reprendre une activité intense, et arrêtez-vous en cas de douleur, de malaise ou de doute. Vous restez
        seul juge de l&apos;exécution des séances proposées.
      </p>
      <h2>Votre compte</h2>
      <p>
        Vous êtes responsable de l&apos;accès à votre adresse email. Vous pouvez supprimer votre compte à tout moment depuis les réglages. Le coach est réservé à
        l&apos;entraînement sportif : le nombre et la longueur des messages sont limités, et nous pouvons suspendre l&apos;accès au coach en cas d&apos;usage
        abusif ou étranger à cet objet.
      </p>
      <h2>Responsabilité</h2>
      <p>
        Dans les limites autorisées par la loi, GritGrove ne saurait être tenu responsable d&apos;une blessure, d&apos;une contre-performance ou d&apos;une perte de
        données liée à l&apos;usage du service ou de services tiers (intervals.icu, montres connectées).
      </p>
      <h2>Droit applicable</h2>
      <p>Ces conditions sont soumises au droit français.</p>
    </LegalLayout>
  );
}
