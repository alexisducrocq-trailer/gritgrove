import { LegalLayout } from "@/components/legal-layout";

export const metadata = { title: "Mentions légales" };

export default function Page() {
  return (
    <LegalLayout title="Mentions légales" updated="3 décembre 2026">
      <h2>Éditeur</h2>
      <p>
        GritGrove est édité par {process.env.LEGAL_EDITOR_NAME ?? "[NOM DE L'ÉDITEUR À COMPLÉTER]"}, {process.env.LEGAL_EDITOR_ADDRESS ?? "[ADRESSE OU STATUT À COMPLÉTER]"}.
        Contact : {process.env.LEGAL_CONTACT_EMAIL ?? "[EMAIL DE CONTACT À COMPLÉTER]"}.
      </p>
      <p>Directeur de la publication : {process.env.LEGAL_EDITOR_NAME ?? "[NOM À COMPLÉTER]"}.</p>
      <h2>Hébergement</h2>
      <p>
        Le site et les données sont hébergés en France par Clever Cloud SAS, 3 rue de l&apos;Allier, 44000 Nantes, France (clever.cloud).
      </p>
      <h2>Statut</h2>
      <p>GritGrove est un service en version bêta, gratuit, proposé sans garantie de disponibilité. GritGrove est un projet indépendant, sans lien avec les organisateurs des courses citées.</p>
    </LegalLayout>
  );
}
