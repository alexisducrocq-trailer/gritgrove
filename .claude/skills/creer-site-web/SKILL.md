---
name: creer-site-web
description: Démarrer un nouveau site ou une app web B2C (Next.js + PostgreSQL) prêt pour une mise en ligne rapide en bêta, hébergé en France. À utiliser au lancement de tout nouveau projet web.
---

# Créer un site ou une app web (stack par défaut)

Objectif : passer d'une idée à une bêta en ligne en un weekend, sans dette qui bloque la suite.

## Stack par défaut

- **Next.js** (App Router, TypeScript, Tailwind), `output: "standalone"` dans `next.config.ts`.
- **PostgreSQL** + **Drizzle ORM** (`drizzle-orm`, `postgres`, `drizzle-kit`). SQL standard uniquement : la base doit pouvoir migrer chez un autre hébergeur (y compris HDS) par simple dump/restore.
- **Validation** : `zod` sur toute entrée utilisateur (server actions, route handlers).
- **Auth** : voir la skill `auth-lien-magique`.
- **Hébergement** : voir la skill `deploiement-clever-cloud`.
- **Données personnelles** : voir la skill `conformite-rgpd-sante` avant d'écrire le schéma.

Avant d'écrire du code Next.js, lire `node_modules/next/dist/docs/` : les versions récentes changent des conventions (ex. `middleware.ts` est devenu `proxy.ts` en v16, `cookies()` et `params` sont asynchrones).

## Étapes

1. `npx create-next-app@latest <nom> --ts --app --tailwind --eslint --src-dir --import-alias "@/*" --use-npm --yes`
2. `npm i drizzle-orm postgres zod jose` et `npm i -D drizzle-kit`
3. Arborescence :
   ```
   src/app/            pages et route handlers
   src/app/(public)/   landing, légal, connexion
   src/app/app/        espace connecté (protégé)
   src/db/schema.ts    schéma Drizzle
   src/db/index.ts     client unique (singleton)
   src/lib/            logique métier (auth, crypto, email, intégrations)
   drizzle/            migrations générées (versionnées)
   ```
4. `drizzle.config.ts` lit `DATABASE_URL` (ou `POSTGRESQL_ADDON_URI` chez Clever Cloud).
5. Script `db:migrate` exécuté au démarrage en production (hook de pré-lancement), jamais à la main.
6. `.env.example` documente chaque variable ; `.env*` est dans `.gitignore`.
7. Pages minimales d'une bêta : accueil, connexion, espace connecté, mentions légales, confidentialité, CGU, page 404. Bandeau ou badge « Bêta » visible.
8. PWA légère : `src/app/manifest.ts` + icônes 192/512/maskable dans `public/`. Pas de service worker tant que ce n'est pas nécessaire.

## Règles de rédaction des textes utilisateurs

- Français simple, phrases complètes, tutoiement ou vouvoiement choisi une fois pour toutes.
- Pas de tiret cadratin, pas de flèches décoratives, pas d'emojis numérotés, pas de superlatifs vides.
- Un écran = une question ou une action principale.

## Checklist avant mise en ligne

- [ ] `npm run build` passe, `npm run lint` sans erreur.
- [ ] Toutes les routes `/app/*` redirigent vers la connexion sans session.
- [ ] Aucun secret dans le dépôt (`git grep -i "sk-\|secret\|password"`).
- [ ] Pages légales en ligne et liées dans le pied de page.
- [ ] Un compte de test parcourt tout le funnel sur mobile.
