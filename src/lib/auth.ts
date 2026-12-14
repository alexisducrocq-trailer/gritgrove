import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { randomToken, sha256 } from "./crypto";
import { APP_URL, IS_PROD } from "./env";
import { sendEmail, escapeHtml } from "./email";

const SESSION_COOKIE = "gg_session";
const SESSION_DAYS = 30;
const LOGIN_TOKEN_MINUTES = 20;

export async function requestLoginLink(rawEmail: string): Promise<void> {
  const email = rawEmail.trim().toLowerCase();
  const recent = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.loginTokens)
    .where(and(eq(schema.loginTokens.email, email), gt(schema.loginTokens.createdAt, new Date(Date.now() - 3600_000))));
  if ((recent[0]?.n ?? 0) >= 5) return; // limite silencieuse

  const token = randomToken();
  await db.insert(schema.loginTokens).values({
    tokenHash: sha256(token),
    email,
    expiresAt: new Date(Date.now() + LOGIN_TOKEN_MINUTES * 60_000),
  });
  const link = `${APP_URL}/auth/verifier?token=${encodeURIComponent(token)}`;
  await sendEmail({
    to: email,
    subject: "Ton lien de connexion GritGrove",
    text: `Salut,\n\nVoici ton lien pour te connecter à GritGrove (valable ${LOGIN_TOKEN_MINUTES} minutes) :\n${link}\n\nOuvre-le sur l'appareil où tu veux utiliser l'app. Si tu n'as rien demandé, ignore cet email.\n\nGritGrove`,
    html: `<p>Salut,</p><p>Voici ton lien pour te connecter à GritGrove, valable ${LOGIN_TOKEN_MINUTES} minutes :</p><p><a href="${escapeHtml(link)}" style="display:inline-block;padding:12px 20px;background:#C65E33;color:#fff;border-radius:8px;text-decoration:none">Me connecter</a></p><p>Ouvre-le sur l'appareil où tu veux utiliser l'app. Si tu n'as rien demandé, ignore cet email.</p>`,
  });
}

/** Consomme le jeton et ouvre une session. Renvoie l'id utilisateur ou null. */
export async function consumeLoginToken(token: string): Promise<string | null> {
  const hash = sha256(token);
  const [row] = await db
    .update(schema.loginTokens)
    .set({ usedAt: new Date() })
    .where(and(eq(schema.loginTokens.tokenHash, hash), isNull(schema.loginTokens.usedAt), gt(schema.loginTokens.expiresAt, new Date())))
    .returning();
  if (!row) return null;

  let [user] = await db.select().from(schema.users).where(eq(schema.users.email, row.email));
  if (!user) [user] = await db.insert(schema.users).values({ email: row.email }).returning();
  await openSession(user.id);
  return user.id;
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
