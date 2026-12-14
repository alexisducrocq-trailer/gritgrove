# Amélioration continue par agents

Deux agents tournent en tâches planifiées Claude (environnement cloud, accès réseau à gritgrove.fr) :

| Agent | Quand | Ce qu'il fait | Où ça arrive |
|---|---|---|---|
| Testeur | Dimanche 20 h 13 (Paris) | Utilise l'app comme un nouvel utilisateur, avec un profil différent chaque semaine, sur téléphone et ordinateur. 5 suggestions max avec capture. | /admin/avis, étiquette « Agent testeur » |
| Veille | Un lundi sur deux, 7 h 22 (Paris) | Lit ce qui est public chez Campus Coach, Runna, 6way, Strava et un « meilleur de sa catégorie » hors sport. 3 idées max avec source. | /admin/avis, étiquette « Veille » |

Le point hebdo du lundi (email de 8 h et synthèse de 8 h 47) reprend ces suggestions avec les avis des testeurs.

## Règles communes

- Proposer, jamais décider : aucun agent ne modifie le code, ne pousse, n'ouvre de PR ni ne déploie. Alexis passe un ticket en « En cours », puis demande la correction dans un fil du projet.
- Compte de démo uniquement (`agent-testeur@demo.gritgrove.invalid`), recréé au début et supprimé à la fin de chaque passage. Jamais de vraie donnée de testeur, jamais de lecture de /admin.
- Ne pas utiliser « Échanger avec Alexis », ni le bouton « Avis » de l'app (les suggestions passent par l'API des agents), ni l'ajout de clé API.
- Pas de doublon : lancer d'abord `node scripts/agents/deposer-suggestion.mjs historique` (suggestions des 120 derniers jours, statut et note d'Alexis). Ne pas reproposer une idée écartée. Si un problème déjà signalé et marqué « fait » est toujours là, le redire en commençant par « Toujours présent ».
- Rédaction des tickets : français, phrases complètes, pas de tiret cadratin, pas de flèches, pas d'emojis, pas de superlatifs vides.

## Format d'un ticket

```
Constat : ce que j'ai vu, où, sur quel appareil, avec quel profil.
Pourquoi ça compte : l'effet pour un débutant (abandon, confusion, perte de confiance...).
Proposition : le changement le plus simple qui règle le problème.
Effort estimé : petit, moyen ou gros. Priorité : haute, moyenne ou basse.
```

## Technique

- Outils : `scripts/agents/outils.mjs` (`ouvrirSessionDemo`, `capture`, `envoyerSuggestion`, `supprimerCompteDemo`) et `scripts/agents/deposer-suggestion.mjs`.
- Routes : `POST/DELETE /api/agents/demo`, `POST/GET/PATCH /api/agents/suggestions` (GET `?complet=1` pour le texte entier, PATCH `{ id, status, note }` pour passer une suggestion d'agent en « fait »), protégées par l'en-tête `x-agents-token` (variable `AGENTS_TOKEN` sur Clever Cloud, secret réseau de l'environnement cloud pour gritgrove.fr).
- Le compte de démo est limité à `DEMO_MESSAGE_LIMIT` messages au coach (8 par défaut) et ne reçoit aucun email de rappel.
- 15 suggestions d'agents par 24 h au maximum.
