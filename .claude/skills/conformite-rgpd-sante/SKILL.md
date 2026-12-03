---
name: conformite-rgpd-sante
description: Rendre une app web conforme au RGPD, en particulier quand elle traite des données de santé ou de bien-être (fréquence cardiaque, HRV, sommeil, poids). À utiliser à la conception du schéma de données, des écrans de consentement et des pages légales.
---

# Conformité RGPD, données de santé incluses

Ce guide donne une base solide pour une bêta. Il ne remplace pas un avis juridique avant une montée en charge.

## 1. Qualifier les données

- Données de santé au sens du RGPD (art. 9, catégorie particulière) : FC, HRV, sommeil, poids, blessures, ressenti de fatigue dès qu'ils renseignent sur l'état de santé. Les données sportives liées (charge, allures) sont souvent rattachées.
- Base légale : **consentement explicite** (art. 9.2.a), distinct des CGU, case non pré-cochée, versionné.
- Obligation d'hébergeur certifié **HDS** (art. L1111-8 du Code de la santé publique) : vise les données collectées lors d'activités de prévention, diagnostic, soins ou suivi médico-social. Une app de coaching sportif grand public n'y entre en principe pas, mais le choix d'un hébergeur qui propose une offre HDS (ex. Clever Cloud, qui couvre aussi PostgreSQL managé) garde la porte ouverte.

## 2. Règles techniques

- Hébergement et sauvegardes dans l'UE, idéalement en France. Lister chaque sous-traitant et le pays de traitement.
- Minimisation : ne stocker que ce qui sert. Les données lues à la volée depuis une API tierce (ex. intervals.icu) ne sont pas recopiées en base sauf besoin.
- Secrets tiers (jetons OAuth, clés API utilisateur) chiffrés en base avec AES-256-GCM, clé dans une variable d'environnement (`APP_ENCRYPTION_KEY`, 32 octets en base64).
- HTTPS partout, cookies `secure`.
- Journal minimal (pas de données de santé dans les logs).
- Transferts hors UE (ex. API d'IA américaine) : les déclarer dans la politique de confidentialité, s'appuyer sur le Data Privacy Framework ou les clauses contractuelles types du fournisseur, et le mentionner au moment du consentement.

## 3. Écrans obligatoires

- Consentement explicite à l'inscription ou avant la première lecture de données de santé, avec lien vers la politique. Stocker `consent_health_at` et `consent_version`.
- Paramètres du compte : exporter mes données (JSON), supprimer mon compte (suppression réelle en cascade, effective immédiatement), retirer mon consentement (coupe l'accès aux données de santé).
- Pied de page : mentions légales, confidentialité, CGU, contact.

## 4. Pages légales (contenu minimal)

- **Mentions légales** : éditeur (nom, adresse ou statut, email), directeur de publication, hébergeur (nom, adresse, téléphone).
- **Politique de confidentialité** : responsable du traitement, données collectées, finalités, bases légales, durées de conservation, sous-traitants et pays, transferts hors UE, droits (accès, rectification, effacement, portabilité, retrait du consentement, réclamation CNIL), contact.
- **CGU** : objet, statut bêta, absence de conseil médical (« consultez un médecin avant de reprendre une activité intense »), responsabilité, résiliation.

## 5. Registre des traitements

Tenir un fichier `docs/registre-rgpd.md` dans le dépôt : un tableau par traitement (finalité, données, base légale, durée, destinataires). Le mettre à jour à chaque nouvelle donnée collectée.
