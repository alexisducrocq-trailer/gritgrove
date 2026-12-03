# GritGrove : règles du dépôt

@AGENTS.md

- Textes destinés aux utilisateurs : français, phrases complètes, pas de tiret cadratin, pas de flèches décoratives, pas d'emojis, pas de superlatifs vides.
- Skills du projet dans `.claude/skills/` : les lire avant de toucher à l'auth, au RGPD, au déploiement ou à intervals.icu.
- Toute nouvelle donnée personnelle collectée : mettre à jour `src/app/confidentialite/page.tsx` et `docs/registre-rgpd.md`.
- Schéma modifié : `npm run db:generate -- --name <nom>` puis commiter le dossier `drizzle/`.
- Vérifier avant de pousser : `npm run typecheck && npm run lint && npm run build`.
