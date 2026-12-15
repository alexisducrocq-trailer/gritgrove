/**
 * Connexion par mot de passe, inscription confirmée par email et mot de passe oublié, sur une vraie base.
 * Lancés seulement si DATABASE_URL est défini (cas des contrôles GitHub).
 */
import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

const hasDb = Boolean(process.env.DATABASE_URL);

// Les cookies de Next.js n'existent pas hors d'une requête : on les simule.
vi.mock("next/headers", () => ({ cookies: async () => ({ set: () => {}, get: () => undefined, delete: () => {} }) }));
// On capture les emails au lieu de les envoyer, pour y lire les liens.
const sent: { to: string; subject: string; text: string }[] = [];
vi.mock("@/lib/email", () => ({
  sendEmail: async (m: { to: string; subject: string; text: string }) => { sent.push(m); },
  escapeHtml: (s: string) => s,
}));

const tokenIn = (text: string) => decodeURIComponent(/token=([^\s&]+)/.exec(text)?.[1] ?? "");

describe.skipIf(!hasDb)("connexion par mot de passe (base de données)", () => {
  const email = `mdp-${Date.now()}@exemple.fr`;

  beforeEach(() => { sent.length = 0; });

  afterAll(async () => {
    const { db, schema } = await import("@/db");
    await db.delete(schema.users).where(eq(schema.users.email, email));
    await db.delete(schema.loginTokens).where(eq(schema.loginTokens.email, email));
  });

  it("l'inscription ne crée le compte qu'une fois l'adresse confirmée", async () => {
    const { db, schema } = await import("@/db");
    const auth = await import("@/lib/auth");
    await auth.requestSignup(email.toUpperCase(), "premier-mot-de-passe");
    expect(await db.select().from(schema.users).where(eq(schema.users.email, email))).toHaveLength(0);
    expect(sent).toHaveLength(1);
    expect(await auth.signInWithPassword(email, "premier-mot-de-passe")).toEqual({ ok: false, reason: "invalide" });

    const userId = await auth.consumeLoginToken(tokenIn(sent[0].text));
    expect(userId).toBeTruthy();
    const ok = await auth.signInWithPassword(` ${email.toUpperCase()} `, "premier-mot-de-passe");
    expect(ok).toEqual({ ok: true, userId });
    expect(await auth.signInWithPassword(email, "mauvais")).toEqual({ ok: false, reason: "invalide" });
  });

  it("un lien de réinitialisation ne sert pas de lien de connexion", async () => {
    const auth = await import("@/lib/auth");
    await auth.requestPasswordReset(email);
    expect(await auth.consumeLoginToken(tokenIn(sent[0].text))).toBeNull();
  });

  it("mot de passe oublié : le nouveau remplace l'ancien, une seule fois, et ferme les autres sessions", async () => {
    const { db, schema } = await import("@/db");
    const auth = await import("@/lib/auth");
    const [user] = await db.select().from(schema.users).where(eq(schema.users.email, email));
    await db.insert(schema.sessions).values({ idHash: `ancienne-${Date.now()}`, userId: user.id, expiresAt: new Date(Date.now() + 86400_000) });

    await auth.requestPasswordReset(email);
    const token = tokenIn(sent[0].text);
    expect(await auth.resetPassword(token, "nouveau-mot-de-passe")).toBe(user.id);
    expect(await auth.resetPassword(token, "encore-un-autre")).toBeNull();

    expect(await auth.signInWithPassword(email, "premier-mot-de-passe")).toEqual({ ok: false, reason: "invalide" });
    expect((await auth.signInWithPassword(email, "nouveau-mot-de-passe")).ok).toBe(true);
    const sessions = await db.select().from(schema.sessions).where(eq(schema.sessions.userId, user.id));
    expect(sessions.some((s) => s.idHash.startsWith("ancienne-"))).toBe(false);
  });

  it("mot de passe oublié pour une adresse inconnue : rien n'est envoyé", async () => {
    const auth = await import("@/lib/auth");
    await auth.requestPasswordReset(`inconnu-${Date.now()}@exemple.fr`);
    expect(sent).toHaveLength(0);
  });

  it("une nouvelle inscription sur une adresse déjà inscrite ne change pas le mot de passe", async () => {
    const auth = await import("@/lib/auth");
    await auth.requestSignup(email, "tentative-de-vol");
    expect(sent[0].subject).toMatch(/déjà un compte/);
    expect(await auth.consumeLoginToken(tokenIn(sent[0].text))).toBeNull();
    expect((await auth.signInWithPassword(email, "nouveau-mot-de-passe")).ok).toBe(true);
  });

  it("après 10 échecs, le compte est bloqué 15 minutes, même avec le bon mot de passe", async () => {
    const auth = await import("@/lib/auth");
    for (let i = 0; i < 9; i++) expect((await auth.signInWithPassword(email, `faux-${i}`)) ).toEqual({ ok: false, reason: "invalide" });
    expect(await auth.signInWithPassword(email, "faux-10")).toEqual({ ok: false, reason: "bloque" });
    expect(await auth.signInWithPassword(email, "nouveau-mot-de-passe")).toEqual({ ok: false, reason: "bloque" });
  });
});
