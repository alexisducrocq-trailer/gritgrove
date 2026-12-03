# GritGrove

Coach d'endurance en ligne (bêta) : il lit les séances et la forme de l'athlète sur intervals.icu, tient compte de ses contraintes et écrit les séances dans son calendrier intervals.icu, d'où elles partent vers sa montre.

## Stack

Next.js 16 (App Router, standalone), PostgreSQL + Drizzle, connexion par lien magique (Brevo), IA Claude (Anthropic) avec outils intervals.icu. Hébergement prévu : Clever Cloud, Paris.

## Démarrer en local

```bash
cp .env.example .env.local   # puis remplir DATABASE_URL et APP_ENCRYPTION_KEY au minimum
npm install
npm run db:migrate
npm run dev
```

Sans `BREVO_API_KEY`, le lien de connexion s'affiche dans le terminal. Sans `ANTHROPIC_API_KEY`, le coach répond qu'il n'est pas configuré.

## Organisation

- `src/app` : pages (accueil, connexion, onboarding, connecter, app, réglages, légal) et routes API (`/api/coach`, `/api/intervals/*`, `/api/export`).
- `src/lib/auth.ts` : comptes et sessions. `src/lib/intervals.ts` : client intervals.icu (OAuth ou clé API).
- `src/lib/coach/` : charte du coach (`prompt.ts`), contexte athlète (`context.ts`), outils (`tools.ts`), boucle Claude (`engine.ts`), quota et coûts (`billing.ts`).
- `drizzle/` : migrations SQL, appliquées au démarrage par `scripts/migrate.mjs`.
- `.claude/skills/` : skills réutilisables pour de futurs projets web.

## Quota IA

Chaque compte dispose de `FREE_QUOTA_USD` (5 $ par défaut) d'échanges payés par l'app. Au-delà, l'utilisateur peut enregistrer sa propre clé Anthropic dans les réglages. Le coût de chaque appel est enregistré dans `ai_usage`.
