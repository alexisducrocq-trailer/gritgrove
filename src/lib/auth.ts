import "server-only";
import crypto from "node:crypto";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt, like, lt, sql } from "drizzle-orm";
import { betterAuth, type BetterAuthPlugin } from "better-auth";
import { APIError, createAuthEndpoint, createAuthMiddleware, getSessionFromCtx, isAPIError } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { magicLink } from "better-auth/plugins";
import { nextCookies } from "better-auth/next-js";
import { db, schema } from "@/db";
import { randomToken, sha256 } from "./crypto";
import { APP_URL, IS_PROD } from "./env";
import { sendEmail, escapeHtml } from "./email";
import { googleConfig } from "./google";
import { hashPassword, passwordProblem, PASSWORD_MAX, PASSWORD_MIN, verifyPassword } from "./password";

/*
 * Connexion de GritGrove, confiée à Better Auth (https://better-auth.com) :
 * email + mot de passe, lien magique, compte Google, mot de passe oublié, sessions en cookie, limite d'essais par adresse IP.
 * Ce fichier règle la bibliothèque et ajoute ce qu'elle ne fait pas seule :
 * blocage d'un compte après 10 échecs, refus des mots de passe courants, plafond d'emails par adresse,
 * confirmation d'inscription protégée par le mot de passe, reprise des sessions d'avant la migration.
 */

const SESSION_DAYS = 30;
const LOGIN_LINK_MINUTES = 20;
const SIGNUP_LINK_HOURS = 24;
const RESET_LINK_MINUTES = 60;
const MAX_EMAILS_PER_HOUR = 5;
const MAX_FAILED_LOGINS = 10;
const LOCK_MINUTES = 15;
const LEGACY_COOKIE = "gg_session";

export const LOCKED_MESSAGE = "Trop d'essais avec ce compte. Attends 15 minutes, ou choisis un nouveau mot de passe avec « Mot de passe oublié ».";

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

/** Secret de signature des cookies et des liens, dérivé de APP_ENCRYPTION_KEY (aucune variable de plus à créer). */
function authSecret(): string {
  const raw = process.env.BETTER_AUTH_SECRET ?? process.env.APP_ENCRYPTION_KEY;
  if (!raw) {
    if (IS_PROD) throw new Error("APP_ENCRYPTION_KEY manquant");
    return "gritgrove-secret-de-developpement-uniquement-0123456789";
  }
  return Buffer.from(crypto.hkdfSync("sha256", raw, "gritgrove", "better-auth", 32)).toString("hex");
}

// ---------- Compteurs par adresse email (essais manqués, emails envoyés) ----------

const eventKey = (kind: "echec" | "email", email: string) => `${kind}:${sha256(normalizeEmail(email))}`;

async function countEvents(key: string, minutes: number): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.authEvents)
    .where(and(eq(schema.authEvents.key, key), gt(schema.authEvents.createdAt, new Date(Date.now() - minutes * 60_000))));
  return row?.n ?? 0;
}

async function addEvent(key: string): Promise<void> {
  await db.insert(schema.authEvents).values({ key });
  // Ménage : rien n'est gardé plus de 24 heures.
  await db.delete(schema.authEvents).where(lt(schema.authEvents.createdAt, new Date(Date.now() - 86400_000)));
}

/** Vrai si ce compte a raté 10 connexions dans les 15 dernières minutes (compté aussi pour les adresses inconnues). */
export async function isLoginLocked(email: string): Promise<boolean> {
  return (await countEvents(eventKey("echec", email), LOCK_MINUTES)) >= MAX_FAILED_LOGINS;
}
async function recordFailedLogin(email: string): Promise<void> {
  await addEvent(eventKey("echec", email));
}
async function clearFailedLogins(email: string): Promise<void> {
  await db.delete(schema.authEvents).where(eq(schema.authEvents.key, eventKey("echec", email)));
}

/** Plafond silencieux : au plus 5 emails de connexion par adresse et par heure, quelle que soit l'adresse IP. */
async function mayEmail(email: string): Promise<boolean> {
  const key = eventKey("email", email);
  if ((await countEvents(key, 60)) >= MAX_EMAILS_PER_HOUR) return false;
  await addEvent(key);
  return true;
}

// ---------- Emails ----------

function button(link: string, label: string): string {
  return `<p><a href="${escapeHtml(link)}" style="display:inline-block;padding:12px 20px;background:#C65E33;color:#fff;border-radius:8px;text-decoration:none">${label}</a></p>`;
}

async function emailLoginLink(email: string, token: string) {
  if (!(await mayEmail(email))) return;
  const link = `${APP_URL}/auth/verifier?token=${encodeURIComponent(token)}`;
  await sendEmail({
    to: email,
    subject: "Ton lien de connexion GritGrove",
    text: `Salut,\n\nVoici ton lien pour te connecter à GritGrove (valable ${LOGIN_LINK_MINUTES} minutes) :\n${link}\n\nOuvre-le sur l'appareil où tu veux utiliser l'app. Si tu n'as rien demandé, ignore cet email.\n\nGritGrove`,
    html: `<p>Salut,</p><p>Voici ton lien pour te connecter à GritGrove, valable ${LOGIN_LINK_MINUTES} minutes :</p>${button(link, "Me connecter")}<p>Ouvre-le sur l'appareil où tu veux utiliser l'app. Si tu n'as rien demandé, ignore cet email.</p>`,
  });
}

async function emailSignupConfirmation(email: string, token: string) {
  if (!(await mayEmail(email))) return;
  const link = `${APP_URL}/auth/confirmer?token=${encodeURIComponent(token)}`;
  await sendEmail({
    to: email,
    subject: "Confirme ton adresse pour GritGrove",
    text: `Salut,\n\nBienvenue sur GritGrove. Confirme ton adresse pour terminer la création de ton compte (lien valable ${SIGNUP_LINK_HOURS} heures) :\n${link}\n\nEnsuite, tu te connecteras avec ton email et ton mot de passe. Si tu n'as rien demandé, ignore cet email.\n\nGritGrove`,
    html: `<p>Salut,</p><p>Bienvenue sur GritGrove. Confirme ton adresse pour terminer la création de ton compte, le lien est valable ${SIGNUP_LINK_HOURS} heures :</p>${button(link, "Confirmer mon adresse")}<p>Ensuite, tu te connecteras avec ton email et ton mot de passe. Si tu n'as rien demandé, ignore cet email.</p>`,
  });
}

async function emailPasswordReset(email: string, token: string) {
  if (!(await mayEmail(email))) return;
  const link = `${APP_URL}/auth/mot-de-passe?token=${encodeURIComponent(token)}`;
  await sendEmail({
    to: email,
    subject: "Choisis un nouveau mot de passe GritGrove",
    text: `Salut,\n\nPour choisir un nouveau mot de passe, ouvre ce lien (valable ${RESET_LINK_MINUTES} minutes) :\n${link}\n\nSi tu n'as rien demandé, ignore cet email : ton mot de passe actuel reste valable.\n\nGritGrove`,
    html: `<p>Salut,</p><p>Pour choisir un nouveau mot de passe, ouvre ce lien, valable ${RESET_LINK_MINUTES} minutes :</p>${button(link, "Choisir un nouveau mot de passe")}<p>Si tu n'as rien demandé, ignore cet email : ton mot de passe actuel reste valable.</p>`,
  });
}

/** Inscription sur une adresse déjà inscrite : on le dit par email (pas à l'écran) avec un lien pour choisir un mot de passe. */
async function emailAlreadyRegistered(user: { id: string; email: string }) {
  if (!(await mayEmail(user.email))) return;
  const token = randomToken(24);
  const ctx = await getAuth().$context;
  await ctx.internalAdapter.createVerificationValue({
    identifier: `reset-password:${token}`,
    value: user.id,
    expiresAt: new Date(Date.now() + RESET_LINK_MINUTES * 60_000),
  });
  const reset = `${APP_URL}/auth/mot-de-passe?token=${encodeURIComponent(token)}`;
  await sendEmail({
    to: user.email,
    subject: "Tu as déjà un compte GritGrove",
    text: `Salut,\n\nQuelqu'un (sans doute toi) a voulu créer un compte GritGrove avec cette adresse, mais tu en as déjà un.\n\nConnecte-toi sur ${APP_URL}/connexion. Si tu n'as pas encore de mot de passe ou si tu l'as oublié, choisis-en un ici (lien valable ${RESET_LINK_MINUTES} minutes) :\n${reset}\n\nSi tu n'as rien demandé, ignore cet email.\n\nGritGrove`,
    html: `<p>Salut,</p><p>Quelqu'un (sans doute toi) a voulu créer un compte GritGrove avec cette adresse, mais tu en as déjà un.</p><p>Connecte-toi sur <a href="${escapeHtml(APP_URL)}/connexion">${escapeHtml(APP_URL.replace(/^https?:\/\//, ""))}/connexion</a>. Si tu n'as pas encore de mot de passe ou si tu l'as oublié, choisis-en un ici, le lien est valable ${RESET_LINK_MINUTES} minutes :</p>${button(reset, "Choisir mon mot de passe")}<p>Si tu n'as rien demandé, ignore cet email.</p>`,
  });
}

// ---------- Après un changement de mot de passe ----------

/** Annule tous les liens encore valables de ce compte (connexion et réinitialisation) et ses anciennes sessions. */
async function revokeLinksAndLegacySessions(user: { id: string; email: string }) {
  // Les liens de réinitialisation portent l'identifiant du compte (leur jeton n'est stocké qu'en empreinte).
  await db.delete(schema.authVerifications).where(eq(schema.authVerifications.value, user.id));
  await db.delete(schema.authVerifications).where(and(
    like(schema.authVerifications.identifier, "magic-link:%"),
    sql`${schema.authVerifications.value}::jsonb->>'email' = ${normalizeEmail(user.email)}`,
  ));
  await db.delete(schema.legacySessions).where(eq(schema.legacySessions.userId, user.id));
}

// ---------- Contrôles ajoutés aux pages de Better Auth ----------

const PASSWORD_FIELD: Record<string, "password" | "newPassword"> = {
  "/sign-up/email": "password",
  "/reset-password": "newPassword",
  "/change-password": "newPassword",
  "/set-password": "newPassword",
};

const beforeHook = createAuthMiddleware(async (ctx) => {
  const field = PASSWORD_FIELD[ctx.path];
  if (field) {
    const problem = passwordProblem(String(ctx.body?.[field] ?? ""));
    if (problem) throw new APIError("BAD_REQUEST", { code: "MOT_DE_PASSE_REFUSE", message: problem });
  }
  const email = await attemptEmail(ctx);
  if (email && (await isLoginLocked(email))) throw new APIError("TOO_MANY_REQUESTS", { code: "COMPTE_BLOQUE", message: LOCKED_MESSAGE });
});

/** Adresse visée par un essai de mot de passe : connexion, ou changement depuis les réglages (compte connecté). */
async function attemptEmail(ctx: Parameters<Parameters<typeof createAuthMiddleware>[0]>[0]): Promise<string | null> {
  if (ctx.path === "/sign-in/email") return typeof ctx.body?.email === "string" ? ctx.body.email : null;
  if (ctx.path === "/change-password") return (await getSessionFromCtx(ctx).catch(() => null))?.user.email ?? null;
  return null;
}

const afterHook = createAuthMiddleware(async (ctx) => {
  const email = await attemptEmail(ctx);
  if (!email) return;
  const returned = ctx.context.returned;
  const wrongPassword = isAPIError(returned) && (returned.statusCode === 401 || returned.body?.code === "INVALID_PASSWORD");
  if (wrongPassword) await recordFailedLogin(email);
  else if (ctx.path === "/change-password" && !isAPIError(returned) && ctx.context.newSession) await afterPasswordChange(ctx.context.newSession.user);
  else if (ctx.context.newSession) await clearFailedLogins(email);
});

// ---------- Reprise des sessions ouvertes avant Better Auth ----------

async function legacyUserId(token: string | undefined): Promise<string | null> {
  if (!token) return null;
  const [row] = await db
    .select({ userId: schema.legacySessions.userId })
    .from(schema.legacySessions)
    .where(and(eq(schema.legacySessions.idHash, sha256(token)), gt(schema.legacySessions.expiresAt, new Date())));
  return row?.userId ?? null;
}

/** Remplace une ancienne session (cookie gg_session) par une session Better Auth, sans redemander de connexion. */
const legacySessionPlugin = {
  id: "gritgrove-reprise-session",
  endpoints: {
    repriseSession: createAuthEndpoint("/gritgrove/reprise-session", { method: "POST", requireHeaders: true }, async (ctx) => {
      const token = ctx.getCookie(LEGACY_COOKIE) ?? undefined;
      const userId = await legacyUserId(token);
      if (!userId) return ctx.json({ ok: false });
      const user = await ctx.context.internalAdapter.findUserById(userId);
      if (!user) return ctx.json({ ok: false });
      const session = await ctx.context.internalAdapter.createSession(user.id);
      await setSessionCookie(ctx, { session, user });
      await db.delete(schema.legacySessions).where(eq(schema.legacySessions.idHash, sha256(token!)));
      ctx.setCookie(LEGACY_COOKIE, "", { path: "/", maxAge: 0 });
      return ctx.json({ ok: true });
    }),
  },
} satisfies BetterAuthPlugin;

// ---------- Configuration ----------

function createAuth() {
  const google = googleConfig();
  return betterAuth({
    appName: "GritGrove",
    baseURL: APP_URL,
    secret: authSecret(),
    trustedOrigins: [APP_URL],
    telemetry: { enabled: false },
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: {
        users: schema.users,
        authSessions: schema.authSessions,
        authAccounts: schema.authAccounts,
        authVerifications: schema.authVerifications,
        authRateLimits: schema.authRateLimits,
      },
    }),
    user: { modelName: "users" },
    session: { modelName: "authSessions", expiresIn: SESSION_DAYS * 86400, updateAge: 86400 },
    account: {
      modelName: "authAccounts",
      // Une personne déjà inscrite par email retrouve son compte en passant par Google, seulement si Google
      // certifie la même adresse (email_verified) et qu'elle était déjà confirmée chez nous. Jamais d'adresse différente.
      accountLinking: { enabled: true, allowDifferentEmails: false, requireLocalEmailVerified: true },
      // Les jetons Google ne servent à rien d'autre qu'à la connexion : chiffrés s'ils sont gardés.
      encryptOAuthTokens: true,
    },
    socialProviders: google ? { google } : {},
    // Jetons de réinitialisation enregistrés sous forme d'empreinte (les liens magiques aussi, voir plus bas).
    verification: { modelName: "authVerifications", storeIdentifier: { default: "plain", overrides: { "reset-password:": "hashed" } } },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: PASSWORD_MIN,
      maxPasswordLength: PASSWORD_MAX,
      resetPasswordTokenExpiresIn: RESET_LINK_MINUTES * 60,
      revokeSessionsOnPasswordReset: true,
      // Même algorithme qu'avant la migration (scrypt) : les mots de passe existants restent valables.
      password: { hash: hashPassword, verify: ({ hash, password }) => verifyPassword(password, hash) },
      sendResetPassword: async ({ user, token }) => emailPasswordReset(user.email, token),
      onExistingUserSignUp: async ({ user }) => emailAlreadyRegistered(user),
      onPasswordReset: async ({ user }) => {
        // Le lien a été ouvert depuis la boîte mail : l'adresse est prouvée.
        if (!user.emailVerified) await db.update(schema.users).set({ emailVerified: true }).where(eq(schema.users.id, user.id));
        await clearFailedLogins(user.email);
        await revokeLinksAndLegacySessions(user);
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      autoSignInAfterVerification: true,
      expiresIn: SIGNUP_LINK_HOURS * 3600,
      sendVerificationEmail: async ({ user, token }) => emailSignupConfirmation(user.email, token),
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      modelName: "authRateLimits",
      customRules: {
        "/sign-in/email": { window: 60, max: 10 },
        "/sign-up/email": { window: 3600, max: 10 },
        "/sign-in/magic-link": { window: 3600, max: 10 },
        "/sign-in/social": { window: 60, max: 10 },
        "/magic-link/verify": { window: 60, max: 10 },
        "/request-password-reset": { window: 3600, max: 10 },
        "/send-verification-email": { window: 3600, max: 10 },
        "/gritgrove/reprise-session": { window: 60, max: 10 },
      },
    },
    hooks: { before: beforeHook, after: afterHook },
    // Minimisation (RGPD) : on ne garde ni l'adresse IP ni le navigateur avec la session.
    databaseHooks: {
      session: { create: { before: async (session) => ({ data: { ...session, ipAddress: null, userAgent: null } }) } },
    },
    advanced: {
      cookiePrefix: "gg",
      // Refus des requêtes venues d'un autre site (protection CSRF), y compris pendant les tests.
      disableOriginCheck: false,
      database: { generateId: "uuid" },
      // Les emails partent en arrière-plan : le temps de réponse ne dit pas si une adresse a un compte.
      backgroundTasks: { handler: (p) => { p.catch((e) => console.error("Email de connexion", e)); } },
    },
    plugins: [
      magicLink({
        expiresIn: LOGIN_LINK_MINUTES * 60,
        storeToken: "hashed",
        sendMagicLink: async ({ email, token }) => emailLoginLink(normalizeEmail(email), token),
      }),
      legacySessionPlugin,
      nextCookies(), // toujours en dernier
    ],
  });
}

type Auth = ReturnType<typeof createAuth>;
const g = globalThis as unknown as { __auth?: Auth };
/** Instance créée au premier usage (la construction de l'app n'a pas besoin de la base). */
export function getAuth(): Auth {
  g.__auth ??= createAuth();
  return g.__auth;
}

// ---------- Outils pour les pages de l'app ----------

export type CurrentUser = typeof schema.users.$inferSelect & { legacySession: boolean };

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const h = await headers();
  const session = await getAuth().api.getSession({ headers: h });
  let userId: string | null = session?.user.id ?? null;
  let legacy = false;
  if (!userId) {
    userId = await legacyUserId((await cookies()).get(LEGACY_COOKIE)?.value);
    legacy = Boolean(userId);
  }
  if (!userId) return null;
  const [user] = await db.select().from(schema.users).where(eq(schema.users.id, userId));
  return user ? { ...user, legacySession: legacy } : null;
});

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/connexion");
  return user;
}

/** Vrai si le compte a un mot de passe (sinon : connexion par lien email uniquement). */
export async function hasPassword(userId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: schema.authAccounts.id })
    .from(schema.authAccounts)
    .where(and(eq(schema.authAccounts.userId, userId), eq(schema.authAccounts.providerId, "credential"), sql`${schema.authAccounts.password} is not null`));
  return Boolean(row);
}

/** Où envoyer quelqu'un qui vient de se connecter : l'accueil, ou la suite de son inscription. */
export async function homeAfterLogin(userId: string): Promise<"/app" | "/onboarding"> {
  const [p] = await db.select({ done: schema.profiles.onboardedAt }).from(schema.profiles).where(eq(schema.profiles.userId, userId));
  return p?.done ? "/app" : "/onboarding";
}

/** Ferme la session de cet appareil (à appeler depuis une action serveur). */
export async function logout(): Promise<void> {
  const h = await headers();
  await getAuth().api.signOut({ headers: h }).catch(() => {});
  const jar = await cookies();
  const legacy = jar.get(LEGACY_COOKIE)?.value;
  if (legacy) {
    await db.delete(schema.legacySessions).where(eq(schema.legacySessions.idHash, sha256(legacy)));
    jar.delete(LEGACY_COOKIE);
  }
}

/** Ferme toutes les sessions d'un compte (blocage par l'admin, par exemple). */
export async function revokeAllSessions(userId: string): Promise<void> {
  await db.delete(schema.authSessions).where(eq(schema.authSessions.userId, userId));
  await db.delete(schema.legacySessions).where(eq(schema.legacySessions.userId, userId));
}

/** Après un mot de passe choisi depuis les réglages : liens annulés, anciennes sessions fermées. */
export async function afterPasswordChange(user: { id: string; email: string }): Promise<void> {
  await clearFailedLogins(user.email);
  await revokeLinksAndLegacySessions(user);
}
