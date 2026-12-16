---
name: auth-lien-magique
description: Ajouter des comptes utilisateurs par lien magique email (sans mot de passe) à une app Next.js + PostgreSQL, avec sessions en cookie et envoi d'emails via Brevo. À utiliser dès qu'une app a besoin de comptes.
---

# Authentification par lien magique

> Depuis le 15 déc. 2026, GritGrove ne fait plus sa connexion à la main : elle passe par **Better Auth** (voir la dernière section). Les sections suivantes décrivent l'ancienne version maison, utile pour comprendre les choix.

Pourquoi : pas de mot de passe à stocker ni à réinitialiser, inscription et connexion sont le même écran. Suffisant pour une bêta grand public.

## Modèle de données (Drizzle)

- `users` : `id uuid`, `email` unique (stocké en minuscules), `created_at`, `deleted_at`.
- `login_tokens` : `token_hash` (SHA-256, jamais le jeton en clair), `email`, `expires_at` (15 min), `used_at`.
- `sessions` : `id` (hash SHA-256 du jeton de session), `user_id`, `expires_at` (30 jours), `created_at`.

## Flux

1. `POST` du formulaire email (server action) : valider avec zod, limiter à 5 demandes par email et par heure, créer un jeton aléatoire de 32 octets (`crypto.randomBytes`), stocker son hash, envoyer le lien `${APP_URL}/auth/verifier?token=...`. Toujours répondre « Si l'adresse est valide, un lien vient d'être envoyé » (pas d'énumération de comptes).
2. `GET /auth/verifier` (route handler) : hasher le jeton, vérifier non expiré et non utilisé, le marquer utilisé, créer l'utilisateur s'il n'existe pas, créer la session, poser le cookie, rediriger (onboarding si profil incomplet, sinon espace connecté).
3. Cookie `session` : `httpOnly`, `secure` en production, `sameSite: "lax"`, `path: "/"`, `maxAge` 30 jours. Le cookie contient le jeton brut, la base ne stocke que son hash.
4. `getCurrentUser()` dans `src/lib/auth.ts` : lit le cookie, cherche la session par hash, renvoie l'utilisateur ou `null`. `requireUser()` redirige vers `/connexion`.
5. Déconnexion : supprimer la session en base et le cookie.

Ne jamais faire la vérification d'autorisation uniquement dans `proxy.ts` : chaque page et chaque route sensible appelle `requireUser()`.

## Pièges connus

- Les clients mail d'entreprise (Outlook Safe Links) ouvrent les liens pour les analyser et consomment le jeton. Parade simple : la page `/auth/verifier` affiche un bouton « Me connecter » qui fait un `POST` ; seul le `POST` consomme le jeton.
- Le lien doit s'ouvrir sur le même appareil que l'email : le dire dans l'email.
- Normaliser l'email (`trim().toLowerCase()`).

## Envoi d'emails (Brevo, société française)

```ts
await fetch("https://api.brevo.com/v3/smtp/email", {
  method: "POST",
  headers: { "api-key": process.env.BREVO_API_KEY!, "content-type": "application/json" },
  body: JSON.stringify({
    sender: { name: "NomApp", email: process.env.EMAIL_FROM },
    to: [{ email }],
    subject: "Votre lien de connexion",
    htmlContent, textContent,
  }),
});
```

- En développement sans `BREVO_API_KEY`, écrire le lien dans la console au lieu d'envoyer.
- Configurer SPF, DKIM et DMARC du domaine d'envoi dans Brevo, sinon les liens arrivent en spam.
- Plan gratuit Brevo : 300 emails par jour, suffisant pour une bêta.

## Option mot de passe (ajoutée dans GritGrove le 15 déc. 2026)

Quand les utilisateurs trouvent pénible de passer par leur boîte mail à chaque connexion, ajouter un mot de passe en gardant le lien magique en secours.

- Empreinte avec `crypto.scrypt` de Node (N=2^15, r=8, p=3 : réglage OWASP à 32 Mo, sel de 16 octets), format `scrypt$N$r$p$sel$empreinte`, comparaison `timingSafeEqual`. Aucune dépendance.
- `users` : `password_hash` (null = lien email seulement), `password_updated_at`, `failed_logins`, `login_locked_until` (10 échecs : blocage 15 min).
- `login_tokens.purpose` : `connexion`, `inscription` (porte l'empreinte du mot de passe choisi, le compte n'est créé qu'au clic sur le lien de confirmation), `reinitialisation` (1 h, page `/auth/mot-de-passe`, consommé seulement au POST).
- Ne jamais révéler à l'écran si une adresse a un compte : même message pour tout le monde, et pour une inscription sur une adresse existante, envoyer un email « tu as déjà un compte » avec un lien de réinitialisation.
- Adresse inconnue à la connexion : calculer quand même une empreinte factice, pour que le temps de réponse ne trahisse rien.
- Changement ou réinitialisation du mot de passe : supprimer toutes les sessions du compte, puis rouvrir celle de l'appareil courant.
- Les comptes existants n'ont pas de mot de passe : ils passent par « Mot de passe oublié » ou par les réglages.

## Better Auth (GritGrove depuis le 15 déc. 2026)

Configuration dans `src/lib/auth.ts`, pages techniques sous `/api/auth/[...all]`, client dans `src/lib/auth-client.ts`.

- Tables : `users` (avec `name`, `email_verified`, `image`, `updated_at`), `auth_sessions`, `auth_accounts` (mot de passe dans `provider_id = 'credential'`), `auth_verifications`, `auth_rate_limits`, plus `auth_events` (compteurs maison). `generateId: "uuid"`.
- Mots de passe : on garde notre scrypt via `emailAndPassword.password.hash/verify`, ce qui a permis de recopier les empreintes existantes sans réinitialisation (migration 0013).
- Les formulaires de connexion appellent Better Auth depuis le navigateur (`authClient`) : la limite par adresse IP ne s'applique qu'aux requêtes HTTP, pas aux appels `auth.api.*` faits depuis une action serveur.
- Ajouts maison par `hooks.before/after` : blocage 10 échecs / 15 min par adresse (y compris adresses inconnues, pour ne rien révéler), refus des mots de passe courants (`src/lib/common-passwords.ts`), plafond de 5 emails par adresse et par heure.
- Liens des emails : ils mènent à nos pages (`/auth/verifier`, `/auth/confirmer`, `/auth/mot-de-passe`) qui demandent un clic, pour que les antivirus de messagerie ne consomment pas les jetons.
- Confirmation d'inscription : on redemande le mot de passe choisi avant de valider l'adresse (sinon quelqu'un pourrait inscrire ton adresse avec son mot de passe).
- Pièges : `nextCookies()` en dernier plugin ; après un changement de mot de passe dans une action serveur, ne pas appeler `revalidatePath` (la page se recalcule avec l'ancien cookie, fermé) ; en test, Better Auth désactive le contrôle d'origine sauf `advanced.disableOriginCheck: false` ; secret dérivé de `APP_ENCRYPTION_KEY` (pas de nouvelle variable).
- Connexion Google (16 déc. 2026) : `socialProviders.google` seulement si `GOOGLE_CLIENT_ID` et `GOOGLE_CLIENT_SECRET` existent (`src/lib/google.ts`), sinon le bouton est masqué. URI de redirection à déclarer chez Google : `<APP_URL>/api/auth/callback/google`. `mapProfileToUser` vide le nom et la photo (minimisation), `encryptOAuthTokens: true`, rattachement à un compte existant seulement si les deux adresses sont vérifiées (`accountLinking` sans `trustedProviders`). Écran de consentement Google en mode « En production » avec les seuls scopes email, profile, openid : pas de validation Google nécessaire.
- Anciennes sessions (`sessions`, cookie `gg_session`) : encore lues 30 jours et échangées en silence (`/api/auth/gritgrove/reprise-session`). À supprimer ensuite avec les colonnes `password_hash`, `password_updated_at`, `failed_logins`, `login_locked_until` et la table `login_tokens`.

