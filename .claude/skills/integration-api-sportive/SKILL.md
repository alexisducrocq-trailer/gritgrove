---
name: integration-api-sportive
description: Connecter une app à une plateforme sportive (intervals.icu en priorité, Strava ou Garmin ensuite) par OAuth ou clé API, lire activités et forme, écrire des séances planifiées. À utiliser pour toute intégration de données d'entraînement.
---

# Intégrer une API sportive (intervals.icu en référence)

## Principe

intervals.icu centralise déjà montres, capteurs, Strava, Garmin, Zwift, etc. L'app ne se connecte qu'à intervals.icu et guide l'utilisateur pour y relier ses appareils. Une seule intégration à maintenir.

## OAuth intervals.icu

- Demande d'app : https://intervals.icu/oauth/apply (validation manuelle, relancer david@intervals.icu si besoin). Gestion : intervals.icu Settings, Apps, « Manage App » (client_id, secret, URL de retour autorisées).
- Autorisation : `https://intervals.icu/oauth/authorize?client_id=...&redirect_uri=...&scope=ACTIVITY:READ,WELLNESS:READ,CALENDAR:WRITE,SETTINGS:READ&state=...`
- Échange du code (dans les 2 minutes) : `POST https://intervals.icu/api/oauth/token` (form-urlencoded : `client_id`, `client_secret`, `code`). Réponse : `access_token`, `scope`, `athlete { id, name }`.
- Pas de refresh token. Si l'API répond 401/403, marquer la connexion comme expirée et proposer de reconnecter.
- `state` : valeur aléatoire stockée dans un cookie httpOnly de 10 minutes, comparée au retour (anti-CSRF).
- Appels : `Authorization: Bearer <token>`. L'id d'athlète `0` désigne le titulaire du jeton.
- Limite : environ 10 requêtes par seconde par IP.

## Solution de repli : clé API

L'utilisateur copie sa clé (intervals.icu Settings, Developer Settings, API Key) et son id d'athlète (`i12345`). Auth HTTP Basic : utilisateur `API_KEY`, mot de passe = la clé. Utile tant que l'OAuth n'est pas validé ou pour les utilisateurs avancés.

## Endpoints utiles (base `https://intervals.icu/api/v1`)

| Besoin | Requête |
|---|---|
| Profil, zones, sports | `GET /athlete/0` |
| Activités réalisées | `GET /athlete/0/activities?oldest=YYYY-MM-DD&newest=YYYY-MM-DD` |
| Forme et santé (CTL, ATL, HRV, FC repos, sommeil, poids) | `GET /athlete/0/wellness?oldest=...&newest=...` |
| Calendrier (séances prévues, courses) | `GET /athlete/0/events?oldest=...&newest=...` |
| Créer des séances | `POST /athlete/0/events/bulk?upsert=true` avec un tableau d'événements |
| Supprimer une séance | `DELETE /athlete/0/events/{id}` |

Événement séance : `{ category: "WORKOUT", start_date_local: "2027-01-12T00:00:00", type: "Run", name, description, moving_time: 3600, external_id: "app-<uuid>" }`. Le `external_id` permet de retrouver et remplacer les séances créées par l'app sans toucher à celles de l'utilisateur.

Syntaxe de description structurée (interprétée par intervals.icu et envoyée aux montres) :
```
Échauffement
- 15m Z2

Corps de séance 5x
- 3m Z4
- 2m Z1

Retour au calme
- 10m Z1
```
Les cibles peuvent être en zones (`Z2`), en % FTP (`75%`), en allure (`5:00/km Pace`) ou en FC (`70% HR`).

Une seule cible par ligne commençant par « - ». intervals.icu garde la dernière qu'il trouve sur la ligne, même dans une phrase : `- 4h 62-72% cotes max 80%` devient 4 h à 80 %, et `- 1h Z2 jamais en Z4` devient 1 h en Z4 (testé le 1er janvier 2027). Plafonds et consignes chiffrées vont dans la description, sur une ligne sans tiret. Dans GritGrove, `src/lib/session-targets.ts` filtre chaque envoi, puis la séance est relue avec `resolve=true` (watts dans `_power`, FTP dans `ftp`).

## Bonnes pratiques

- Toujours traiter les jetons comme des secrets : chiffrés en base (voir `conformite-rgpd-sante`).
- Résumer les données côté serveur avant de les donner à un modèle d'IA (ex. une ligne par activité) : moins de tokens, moins de données personnelles transmises.
- Gérer les fuseaux : `start_date_local` est en heure locale de l'athlète, sans fuseau.
- Strava et Garmin : leurs API interdisent ou restreignent l'usage de leurs données par une IA tierce ; passer par intervals.icu, qui reçoit les données de l'utilisateur lui-même.
- Les activités arrivées dans intervals.icu par la connexion Strava ne sont pas lisibles par l'API. Celles importées depuis l'archive Strava (« Import All Strava Data », compte Supporter) le sont. Pour un athlète Garmin, préférer l'archive Garmin (« Import All Garmin Data »), sans abonnement. Guides publics : `/guides`.
