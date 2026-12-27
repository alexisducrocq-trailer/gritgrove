# Registre des traitements (GritGrove)

| Traitement | Finalité | Données | Base légale | Durée | Destinataires |
|---|---|---|---|---|---|
| Comptes | Accès au service, connexion par mot de passe ou par lien email | email, dates, empreinte scrypt du mot de passe (facultatif), sessions (jeton, expiration, sans IP ni navigateur), jetons de lien (connexion 20 min et nouveau mot de passe 1 h, stockés hachés ; confirmation d'adresse 24 h, jeton signé non stocké), compteurs d'essais manqués et d'emails envoyés par empreinte d'adresse (24 h), compteurs d'essais par adresse IP (1 h) | Contrat | Vie du compte, 24 mois d'inactivité | Clever Cloud (FR), Brevo (FR) |
| Profil | Personnaliser le coaching | prénom, objectif (course, date, distance ou format de triathlon, dénivelé, chrono visé), niveau, disponibilités, matériel, notes du coach | Contrat | Vie du compte | Clever Cloud (FR), Anthropic (US) |
| Données d'entraînement et de santé | Analyse et planification | activités, FC, HRV, sommeil, ressenti, seuils et zones (lus à la volée sur intervals.icu, non stockés) | Consentement explicite (art. 9.2.a) | Non conservées | Anthropic (US, DPF/CCT) |
| Conversation | Continuité du coaching | messages | Contrat | Vie du compte | Clever Cloud (FR), Anthropic (US) |
| Usage IA | Plafonner le quota offert | tokens, coût | Intérêt légitime | Vie du compte | Clever Cloud (FR) |
| Demande coach humain | Mise en relation | message, profil si accepté | Consentement | Vie du compte | Alexis (email), Brevo (FR) |
| Propositions de séances | Valider les séances avant écriture dans intervals.icu | séances proposées, statut, dates | Contrat | Vie du compte | Clever Cloud (FR), Anthropic (US), intervals.icu après validation |
| Rappel hebdomadaire | Un email le vendredi 16 h si aucune visite depuis le vendredi précédent | date de dernière activité, date du dernier rappel, préférence | Intérêt légitime (désactivable) | Vie du compte | Clever Cloud (FR), Brevo (FR) |
| Ressenti après séance | Ajuster l'entraînement à la fatigue perçue | effort perçu 1-10, niveau d'énergie 1-5, id d'activité | Consentement explicite (art. 9.2.a) | Vie du compte | Clever Cloud (FR), Anthropic (US) |
| Tests de zones | Calculer les zones d'entraînement, éditer le document « Mes zones » | date du test, FC seuil et max, allure seuil, FTP | Consentement explicite (art. 9.2.a) | Vie du compte | Clever Cloud (FR), Anthropic (US) |
| Plan sans intervals.icu | Garder les séances validées et cochées quand aucune montre n'est reliée | date, sport, nom et durée des séances, séance faite ou non | Contrat | Vie du compte | Clever Cloud (FR), Anthropic (US) |
| Avis bêta | Améliorer le service, suivre chaque avis jusqu'à sa résolution et répondre au testeur | message, écran concerné, statut, note interne, réponse envoyée et sa date | Intérêt légitime | Vie du compte | Clever Cloud (FR), Alexis (email via Brevo) |
| Questionnaire des deux semaines | Mesurer l'utilité perçue et les freins | niveau de déception si le service disparaissait, ce qui aide, ce qui manque, dates de réponse ou de report | Intérêt légitime (facultatif) | Vie du compte | Clever Cloud (FR) |
| Point hebdo d'usage | Piloter la bêta | compteurs agrégés, avis et réponses au questionnaire de la semaine, testeurs désignés par un code court (ni email, ni conversation, ni donnée de santé) | Intérêt légitime | Email conservé dans la boîte de l'éditeur | Clever Cloud (FR), Brevo (FR), Alexis (email), Anthropic (US) pour la synthèse hebdomadaire |

Note (14 déc. 2026) : les agents d'amélioration continue (testeur et veille, voir `docs/agents/`) n'utilisent qu'un compte de démo fictif, recréé à chaque passage puis supprimé, et ne lisent aucune donnée de testeur. Leurs suggestions sont des tickets sans donnée personnelle (pas de compte rattaché). Aucun nouveau traitement de données personnelles.

Note (15 déc. 2026) : ajout de la connexion par mot de passe. Le mot de passe n'est jamais stocké en clair (empreinte scrypt). Après 10 essais manqués, le compte est bloqué 15 minutes. Changer de mot de passe ferme les sessions des autres appareils. Le lien de connexion par email reste disponible.

Note (15 déc. 2026, suite) : la connexion passe sur la bibliothèque Better Auth (code ouvert, hébergée chez nous, aucun service tiers ajouté, télémétrie désactivée). Nouvelle donnée : l'adresse IP, utilisée seulement pour limiter les essais de connexion (intérêt légitime : sécurité du service), conservée une heure au plus dans auth_rate_limits. Les sessions ne gardent ni IP ni navigateur. Les mots de passe très courants sont refusés grâce à une liste locale (rien n'est envoyé à l'extérieur).

Note (16 déc. 2026) : ajout de la connexion avec Google (« Continuer avec Google », facultative). Données reçues de Google : adresse email, indication qu'elle est vérifiée, identifiant du compte Google (auth_accounts, provider_id = 'google'), jetons OAuth chiffrés en base et inutilisés. Nom et photo du profil Google ignorés (minimisation). Base légale : contrat. Google agit comme fournisseur d'identité choisi par la personne. Un compte existant n'est rattaché à Google que si les deux adresses sont identiques et vérifiées.
