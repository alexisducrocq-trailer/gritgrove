import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt, inArray, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { randomToken, sha256 } from "./crypto";
import { APP_URL, IS_PROD } from "./env";
import { sendEmail, escapeHtml } from "./email";
import { burnTime, hashPassword, verifyPassword } from "./password";

const SESSION_COOKIE = "gg_session";
const SESSION_DAYS = 30;
const LOGIN_TOKEN_MINUTES = 20;
const SIGNUP_TOKEN_MINUTES = 24 * 60;
const RESET_TOKEN_MINUTES = 60;
const MAX_EMAILS_PER_HOUR = 5;
const MAX_FAILED_LOGINS = 10;
const LOCK_MINUTES = 15;

type Purpose = "connexion" | "inscription" | "reinitialisation";

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

/** Limite silencieuse : au plus 5 emails d'authentification par adresse et par heure. */
async function tooManyEmails(email: string): Promise<boolean> {
  const recent = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.loginTokens)
    .where(and(eq(schema.loginTokens.email, email), gt(schema.loginTokens.createdAt, new Date(Date.now() - 3600_000))));
  return (recent[0]?.n ?? 0) >= MAX_EMAILS_PER_HOUR;
}

async function createToken(email: string, purpose: Purpose, minutes: number, pendingPasswordHash?: string): Promise<string> {
  const token = randomToken();
  await db.insert(schema.loginTokens).values({
    tokenHash: sha256(token),
    email,
    purpose,
    pendingPasswordHash: pendingPasswordHash ?? null,
    expiresAt: new Date(Date.now() + minutes * 60_000),
  });
  return token;
}

function button(link: string, label: string): string {
  return `<p><a href="${escapeHtml(link)}" style="display:inline-block;padding:12px 20px;background:#C65E33;color:#fff;border-radius:8px;text-decoration:none">${label}</a></p>`;
}

export async function requestLoginLink(rawEmail: string): Promise<void> {
  const email = normalizeEmail(rawEmail);
  if (await tooManyEmails(email)) return;
  const token = await createToken(email, "connexion", LOGIN_TOKEN_MINUTES);
  const link = `${APP_URL}/auth/verifier?token=${encodeURIComponent(token)}`;
  await sendEmail({
    to: email,
    subject: "Ton lien de connexion GritGrove",
    text: `Salut,\n\nVoici ton lien pour te connecter à GritGrove (valable ${LOGIN_TOKEN_MINUTES} minutes) :\n${link}\n\nOuvre-le sur l'appareil où tu veux utiliser l'app. Si tu n'as rien demandé, ignore cet email.\n\nGritGrove`,
    html: `<p>Salut,</p><p>Voici ton lien pour te connecter à GritGrove, valable ${LOGIN_TOKEN_MINUTES} minutes :</p>${button(link, "Me connecter")}<p>Ouvre-le sur l'appareil où tu veux utiliser l'app. Si tu n'as rien demandé, ignore cet email.</p>`,
  });
}

/**
 * Création de compte avec mot de passe. L'email est confirmé par un lien avant que le compte existe,
 * pour que personne ne puisse ouvrir un compte au nom d'une adresse qui n'est pas la sienne.
 * Si un compte existe déjà, on le dit par email (et non à l'écran, pour ne pas révéler qui est inscrit).
 */
export async function requestSignup(rawEmail: string, password: string): Promise<void> {
  const email = normalizeEmail(rawEmail);
  if (await tooManyEmails(email)) return;
  const [existing] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, email));
  if (existing) {
    const token = await createToken(email, "reinitialisation", RESET_TOKEN_MINUTES);
    const reset = `${APP_URL}/auth/mot-de-passe?token=${encodeURIComponent(token)}`;
    await sendEmail({
      to: email,
      subject: "Tu as déjà un compte GritGrove",
      text: `Salut,\n\nQuelqu'un (sans doute toi) a voulu créer un compte GritGrove avec cette adresse, mais tu en as déjà un.\n\nConnecte-toi sur ${APP_URL}/connexion. Si tu n'as pas encore de mot de passe ou si tu l'as oublié, choisis-en un ici (lien valable ${RESET_TOKEN_MINUTES} minutes) :\n${reset}\n\nSi tu n'as rien demandé, ignore cet email.\n\nGritGrove`,
      html: `<p>Salut,</p><p>Quelqu'un (sans doute toi) a voulu créer un compte GritGrove avec cette adresse, mais tu en as déjà un.</p><p>Connecte-toi sur <a href="${escapeHtml(APP_URL)}/connexion">${escapeHtml(APP_URL.replace(/^https?:\/\//, ""))}/connexion</a>. Si tu n'as pas encore de mot de passe ou si tu l'as oublié, choisis-en un ici, le lien est valable ${RESET_TOKEN_MINUTES} minutes :</p>${button(reset, "Choisir mon mot de passe")}<p>Si tu n'as rien demandé, ignore cet email.</p>`,
    });
    return;
  }
  const token = await createToken(email, "inscription", SIGNUP_TOKEN_MINUTES, await hashPassword(password));
  const link = `${APP_URL}/auth/verifier?token=${encodeURIComponent(token)}`;
  await sendEmail({
    to: email,
    subject: "Confirme ton adresse pour GritGrove",
    text: `Salut,\n\nBienvenue sur GritGrove. Confirme ton adresse pour terminer la création de ton compte (lien valable 24 heures) :\n${link}\n\nEnsuite, tu te connecteras avec ton email et ton mot de passe. Si tu n'as rien demandé, ignore cet email.\n\nGritGrove`,
    html: `<p>Salut,</p><p>Bienvenue sur GritGrove. Confirme ton adresse pour terminer la création de ton compte, le lien est valable 24 heures :</p>${button(link, "Confirmer mon adresse")}<p>Ensuite, tu te connecteras avec ton email et ton mot de passe. Si tu n'as rien demandé, ignore cet email.</p>`,
  });
}

/** Mot de passe oublié : envoie un lien de réinitialisation si le compte existe, sans le révéler à l'écran. */
export async function requestPasswordReset(rawEmail: string): Promise<void> {
  const email = normalizeEmail(rawEmail);
  if (await tooManyEmails(email)) return;
  const [user] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, email));
  if (!user) return;
  const token = await createToken(email, "reinitialisation", RESET_TOKEN_MINUTES);
  const link = `${APP_URL}/auth/mot-de-passe?token=${encodeURIComponent(token)}`;
  await sendEmail({
    to: email,
    subject: "Choisis un nouveau mot de passe GritGrove",
    text: `Salut,\n\nPour choisir un nouveau mot de passe, ouvre ce lien (valable ${RESET_TOKEN_MINUTES} minutes) :\n${link}\n\nSi tu n'as rien demandé, ignore cet email : ton mot de passe actuel reste valable.\n\nGritGrove`,
    html: `<p>Salut,</p><p>Pour choisir un nouveau mot de passe, ouvre ce lien, valable ${RESET_TOKEN_MINUTES} minutes :</p>${button(link, "Choisir un nouveau mot de passe")}<p>Si tu n'as rien demandé, ignore cet email : ton mot de passe actuel reste valable.</p>`,
  });
}

async function takeToken(token: string, purposes: Purpose[]) {
  const [row] = await db
    .update(schema.loginTokens)
    .set({ usedAt: new Date() })
    .where(and(
      eq(schema.loginTokens.tokenHash, sha256(token)),
      inArray(schema.loginTokens.purpose, purposes),
      isNull(schema.loginTokens.usedAt),
      gt(schema.loginTokens.expiresAt, new Date()),
    ))
    .returning();
  return row ?? null;
}

/** Consomme un lien de connexion ou de confirmation d'inscription et ouvre une session. Renvoie l'id utilisateur ou null. */
export async function consumeLoginToken(token: string): Promise<string | null> {
  const row = await takeToken(token, ["connexion", "inscription"]);
  if (!row) return null;

  let [user] = await db.select().from(schema.users).where(eq(schema.users.email, row.email));
  if (!user) {
    [user] = await db.insert(schema.users).values({
      email: row.email,
      passwordHash: row.pendingPasswordHash,
      passwordUpdatedAt: row.pendingPasswordHash ? new Date() : null,
    }).returning();
  } else if (row.pendingPasswordHash && !user.passwordHash) {
    await db.update(schema.users).set({ passwordHash: row.pendingPasswordHash, passwordUpdatedAt: new Date() }).where(eq(schema.users.id, user.id));
  }
  await openSession(user.id);
  return user.id;
}

/** Mot de passe oublié : applique le nouveau mot de passe, ferme les autres sessions et ouvre celle-ci. */
export async function resetPassword(token: string, password: string): Promise<string | null> {
  const row = await takeToken(token, ["reinitialisation"]);
  if (!row) return null;
  const [user] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, row.email));
  if (!user) return null;
  await setPassword(user.id, password);
  await openSession(user.id);
  return user.id;
}

/** Enregistre un nouveau mot de passe et ferme toutes les sessions ouvertes du compte. */
export async function setPassword(userId: string, password: string): Promise<void> {
  await db.update(schema.users)
    .set({ passwordHash: await hashPassword(password), passwordUpdatedAt: new Date(), failedLogins: 0, loginLockedUntil: null })
    .where(eq(schema.users.id, userId));
  await db.delete(schema.sessions).where(eq(schema.sessions.userId, userId));
}

export type PasswordLogin = { ok: true; userId: string } | { ok: false; reason: "invalide" | "bloque" };

/** Connexion email + mot de passe. Après 10 échecs, le compte est bloqué 15 minutes. */
export async function signInWithPassword(rawEmail: string, password: string): Promise<PasswordLogin> {
  const email = normalizeEmail(rawEmail);
  const [user] = await db.select().from(schema.users).where(eq(schema.users.email, email));
  if (!user?.passwordHash) {
    await burnTime(password);
    return { ok: false, reason: "invalide" };
  }
  if (user.loginLockedUntil && user.loginLockedUntil > new Date()) return { ok: false, reason: "bloque" };
  if (!(await verifyPassword(password, user.passwordHash))) {
    const failures = user.failedLogins + 1;
    const lock = failures >= MAX_FAILED_LOGINS;
    await db.update(schema.users)
      .set({ failedLogins: lock ? 0 : failures, loginLockedUntil: lock ? new Date(Date.now() + LOCK_MINUTES * 60_000) : user.loginLockedUntil })
      .where(eq(schema.users.id, user.id));
    return { ok: false, reason: lock ? "bloque" : "invalide" };
  }
  if (user.failedLogins || user.loginLockedUntil) {
    await db.update(schema.users).set({ failedLogins: 0, loginLockedUntil: null }).where(eq(schema.users.id, user.id));
  }
  await openSession(user.id);
  return { ok: true, userId: user.id };
}

/** Où envoyer quelqu'un qui vient de se connecter : l'accueil, ou la suite de son inscription. */
export async function homeAfterLogin(userId: string): Promise<"/app" | "/onboarding"> {
  const [p] = await db.select({ done: schema.profiles.onboardedAt }).from(schema.profiles).where(eq(schema.profiles.userId, userId));
  return p?.done ? "/app" : "/onboarding";
}

/** Ouvre une session pour ce compte et pose le cookie. */
export async function openSession(userId: string): Promise<void> {
  const sessionToken = randomToken();
  await db.insert(schema.sessions).values({
    idHash: sha256(sessionToken),
    userId,
    expiresAt: new Date(Date.now() + SESSION_DAYS * 86400_000),
  });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, sessionToken, {
    httpOnly: true, secure: IS_PROD, sameSite: "lax", path: "/", maxAge: SESSION_DAYS * 86400,
  });
}

export type CurrentUser = typeof schema.users.$inferSelect;

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const rows = await db
    .select({ user: schema.users })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(and(eq(schema.sessions.idHash, sha256(token)), gt(schema.sessions.expiresAt, new Date())));
  return rows[0]?.user ?? null;
}

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/connexion");
  return user;
}

export async function logout(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.delete(schema.sessions).where(eq(schema.sessions.idHash, sha256(token)));
  jar.delete(SESSION_COOKIE);
}
