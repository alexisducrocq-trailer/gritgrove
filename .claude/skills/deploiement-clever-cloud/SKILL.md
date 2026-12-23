---
name: deploiement-clever-cloud
description: Mettre en ligne une app Next.js + PostgreSQL chez Clever Cloud (France), avec domaine personnalisé, variables d'environnement et migrations automatiques. À utiliser pour tout déploiement souverain en France.
---

# Déploiement chez Clever Cloud (France)

Pourquoi Clever Cloud : société française, datacenters en France, PostgreSQL managé, déploiement par `git push` ou depuis GitHub, et une offre HDS couvrant aussi la base managée si le projet le demande plus tard.

## Préparer l'app

- `next.config.ts` : `output: "standalone"`.
- `package.json` :
  ```json
  "scripts": {
    "build": "next build",
    "start": "node .next/standalone/server.js",
    "db:migrate": "drizzle-kit migrate"
  },
  "engines": { "node": "22" }
  ```
- Copier les fichiers statiques dans le standalone après le build : `cp -r public .next/standalone/ && cp -r .next/static .next/standalone/.next/`. À mettre dans `CC_POST_BUILD_HOOK`.
- Le serveur doit écouter sur le port `8080` : variable `PORT=8080`, `HOSTNAME=0.0.0.0`.

## Créer les ressources (console Clever Cloud)

1. Créer une organisation, puis une application **Node.js**, région **Paris**, liée au dépôt GitHub (branche `main`).
2. Créer un add-on **PostgreSQL**, région Paris, et le lier à l'application : la variable `POSTGRESQL_ADDON_URI` est injectée automatiquement.
3. Variables d'environnement de l'application :
   - `CC_PRE_RUN_HOOK=npm run db:migrate`
   - `CC_POST_BUILD_HOOK=cp -r public .next/standalone/ && cp -r .next/static .next/standalone/.next/`
   - `PORT=8080`, `HOSTNAME=0.0.0.0`, `NODE_ENV=production`
   - les secrets de l'app (`APP_URL`, `APP_ENCRYPTION_KEY`, clés API...). **C'est le propriétaire qui les saisit dans la console**, ils ne passent jamais par un chat ni par le dépôt.
4. Domaine : dans l'application, Domain names, ajouter `www.domaine.fr` et `domaine.fr`. Chez le registrar : `CNAME www -> domain.par.clever-cloud.com.` et pour l'apex des enregistrements `A` vers les IP indiquées par Clever Cloud. Le certificat HTTPS est automatique (Let's Encrypt).

## Coût indicatif (bêta)

- Instance Node la plus petite (XS ou nano) et add-on PostgreSQL de plus petite taille : quelques dizaines d'euros par mois au total. Vérifier la grille actuelle sur clever.cloud/pricing avant de s'engager.
- Activer une alerte de consommation dans la console.

## Après chaque déploiement

- Vérifier les logs de démarrage (migrations passées, serveur à l'écoute).
- Tester connexion, une page protégée et une écriture en base.

## Passer en HDS plus tard

Demander un contrat HDS à un account manager Clever Cloud, puis recréer l'application et l'add-on PostgreSQL dans une région HDS et faire un `pg_dump`/`pg_restore`. Le code ne change pas tant qu'on reste en SQL standard.


## Faits vérifiés dans la doc Clever Cloud (déc. 2026)

- Clever Cloud ne lance pas le script `build` : mettre `CC_POST_BUILD_HOOK=npm run build`. Démarrage par `npm start` (ou `CC_RUN_COMMAND`).
- Écouter sur `PORT` (8080) et `0.0.0.0` (`HOSTNAME=0.0.0.0` pour le serveur standalone Next.js).
- Migrations : `CC_PRE_RUN_HOOK=npm run db:migrate`. Dépendances de dev nécessaires au build : `CC_NODE_DEV_DEPENDENCIES=install`.
- Base PostgreSQL : variable `POSTGRESQL_ADDON_URI` injectée par l'add-on lié (accepter aussi `DATABASE_URL`).
- Tâches planifiées : `clevercloud/cron.json` = tableau JSON de chaînes `"M H j m js commande"`, en UTC, chemins absolus avec `$ROOT`. Pour avoir les variables d'environnement, appeler un script exécutable dont la première ligne est `#! /bin/bash -l` (sans préfixer `/bin/bash`). Le cron tourne sur chaque instance : sortir si `$INSTANCE_NUMBER` n'est pas `0`.
- Mémoire : une machine XS a 1 Go. La construction Next.js peut y mourir pendant « Running TypeScript », sans message clair. Désactiver cette vérification dans la construction (`typescript.ignoreBuildErrors`) quand la CI la fait déjà, couper cartes de source et cache Turbopack, et construire en CI avec 800 Mo pour détecter une dérive.
- Heure locale française : planifier aux deux heures UTC possibles (été/hiver) et laisser l'app vérifier l'heure de Paris.
