/**
 * Connexion (Better Auth) sur une vraie base : inscription confirmée, mot de passe, lien email,
 * mot de passe oublié, blocages et reprise des comptes et sessions d'avant la migration.
 * Les requêtes passent par le même chemin que celles du navigateur (/api/auth/...).
 * Lancés seulement si DATABASE_URL est défini (cas des contrôles GitHub).
 */
import { eq, like } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

const hasDb = Boolean(process.env.DATABASE_URL);
const APP = "http://localhost:3000";

// Requête simulée pour les actions serveur (en-têtes et cookies de Next.js n'existent pas hors d'une requête).
const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ origin: APP, cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; ") }),
  cookies: async () => ({
    get: (k: string) => (jar.has(k) ? { name: k, value: jar.get(k) } : undefined),
    set: (k: string, v: string) => { jar.set(k, v); },
    delete: (k: string) => { jar.delete(k); },
  }),
}));
vi.mock("next/navigation", () => ({ redirect: (url: string) => { throw new Error(`REDIRECT ${url}`); } }));
// On capture les emails au lieu de les envoyer, pour y lire les liens.
const sent: { to: string; subject: string; text: string }[] = [];
vi.mock("@/lib/email", () => ({
  sendEmail: async (m: { to: string; subject: string; text: string }) => { sent.push(m); },
  escapeHtml: (s: string) => s,
}));

const tokenIn = (text: string) => decodeURIComponent(/token=([^\s&]+)/.exec(text)?.[1] ?? "");
const waitMail = async (n = 1) => vi.waitFor(() => { if (sent.length < n) throw new Error("email attendu"); }, { timeout: 3000 });
let ipCounter = 1;
const newIp = () => `10.0.${Math.floor(ipCounter / 250)}.${(ipCounter++ % 250) + 1}`;

type Call = { status: number; body: Record<string, unknown> | null; cookies: string[] };
/** Appelle /api/auth/... comme le ferait le navigateur, depuis une adresse IP donnée. */
async function call(path: string, opts: { body?: unknown; cookie?: string; ip?: string; method?: string } = {}): Promise<Call> {
  const { getAuth } = await import("@/lib/auth");
  const method = opts.method ?? (opts.body ? "POST" : "GET");
  const res = await getAuth().handler(new Request(`${APP}/api/auth${path}`, {
    method,
    headers: {
      origin: APP,
      "x-forwarded-for": opts.ip ?? newIp(),
      ...(opts.body ? { "content-type": "application/json" } : {}),
      ...(opts.cookie ? { cookie: opts.cookie } : {}),
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  }));
  const text = await res.text();
  let body: Record<string, unknown> | null = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = null; }
  return { status: res.status, body, cookies: res.headers.getSetCookie() };
}
const sessionCookie = (c: Call) => c.cookies.find((x) => x.startsWith("gg.session_token="))?.split(";")[0];
const signIn = (email: string, password: string, ip?: string) => call("/sign-in/email", { body: { email, password }, ip });

describe.skipIf(!hasDb)("connexion avec Better Auth (base de données)", () => {
  const stamp = Date.now();
  const email = `mdp-${stamp}@exemple.fr`;
  const others: string[] = [];
  const mk = (name: string) => { const e = `${name}-${stamp}@exemple.fr`; others.push(e); return e; };

  beforeEach(() => { sent.length = 0; jar.clear(); });

  afterAll(async () => {
    const { db, schema } = await import("@/db");
    for (const e of [email, ...others]) await db.delete(schema.users).where(eq(schema.users.email, e));
    await db.delete(schema.authEvents).where(like(schema.authEvents.key, "%"));
    await db.delete(schema.authRateLimits).where(like(schema.authRateLimits.key, "10.%"));
  });

  it("inscription : le compte ne sert qu'une fois l'adresse confirmée avec le mot de passe choisi", async () => {
    const { db, schema } = await import("@/db");
    const r = await call("/sign-up/email", { body: { email: email.toUpperCase(), password: "trois mots sans rapport", name: "" } });
    expect(r.status).toBe(200);
    expect(sessionCookie(r)).toBeUndefined();
    await waitMail();
    expect(sent[0].text).toContain("/auth/confirmer?token=");

    const refused = await signIn(email, "trois mots sans rapport");
    expect(refused.status).toBe(403);
    expect(refused.body?.code).toBe("EMAIL_NOT_VERIFIED");

    const { confirmSignup } = await import("@/app/auth/confirmer/actions");
    const form = (password: string) => { const f = new FormData(); f.set("token", tokenIn(sent[0].text)); f.set("password", password); return f; };
    // Quelqu'un qui clique sur le lien sans connaître le mot de passe ne confirme rien.
    expect((await confirmSignup({}, form("mauvais mot de passe"))).error).toMatch(/pas le mot de passe/);
    const [before] = await db.select().from(schema.users).where(eq(schema.users.email, email));
    expect(before.emailVerified).toBe(false);
    await expect(confirmSignup({}, form("trois mots sans rapport"))).rejects.toThrow("REDIRECT /auth/suite");

    const ok = await signIn(` ${email.toUpperCase()} `.trim(), "trois mots sans rapport");
    expect(ok.status).toBe(200);
    expect(sessionCookie(ok)).toBeTruthy();
    const me = await call("/get-session", { cookie: sessionCookie(ok) });
    expect((me.body?.user as { email: string }).email).toBe(email);
  });

  it("une nouvelle inscription sur une adresse déjà inscrite ne change pas le mot de passe et prévient par email", async () => {
    const r = await call("/sign-up/email", { body: { email, password: "tentative de vol", name: "" } });
    expect(r.status).toBe(200);
    await waitMail();
    expect(sent[0].subject).toMatch(/déjà un compte/);
    expect((await signIn(email, "tentative de vol")).status).toBe(401);
    expect((await signIn(email, "trois mots sans rapport")).status).toBe(200);
  });

  it("les mots de passe trop courants sont refusés", async () => {
    for (const password of ["azerty123", "Marathon2027!", "motdepasse"]) {
      const r = await call("/sign-up/email", { body: { email: mk("courant"), password, name: "" } });
      expect(r.status).toBe(400);
      expect(r.body?.code).toBe("MOT_DE_PASSE_REFUSE");
    }
  });

  it("mot de passe oublié : le nouveau remplace l'ancien, une seule fois, et ferme les autres sessions et liens", async () => {
    const { db, schema } = await import("@/db");
    const other = sessionCookie(await signIn(email, "trois mots sans rapport"));
    await call("/sign-in/magic-link", { body: { email, callbackURL: "/auth/suite" } });
    await waitMail();
    const oldMagic = tokenIn(sent[0].text);
    sent.length = 0;

    await call("/request-password-reset", { body: { email } });
    await waitMail();
    const token = tokenIn(sent[0].text);
    // Le jeton n'est jamais stocké tel quel en base.
    expect(await db.select().from(schema.authVerifications).where(like(schema.authVerifications.identifier, `%${token}%`))).toHaveLength(0);
    const { chooseNewPassword } = await import("@/app/auth/mot-de-passe/actions");
    const f = new FormData(); f.set("token", token); f.set("password", "un tout nouveau secret");
    await expect(chooseNewPassword({}, f)).rejects.toThrow("REDIRECT /auth/suite");
    await expect(chooseNewPassword({}, f)).rejects.toThrow("REDIRECT /auth/mot-de-passe?erreur=1");

    expect((await signIn(email, "trois mots sans rapport")).status).toBe(401);
    expect((await signIn(email, "un tout nouveau secret")).status).toBe(200);
    expect((await call("/get-session", { cookie: other })).body).toBeNull();
    const magic = await call(`/magic-link/verify?token=${oldMagic}&callbackURL=/auth/suite&errorCallbackURL=/auth/verifier`);
    expect(sessionCookie(magic)).toBeUndefined();
    const [u] = await db.select().from(schema.users).where(eq(schema.users.email, email));
    expect(u.emailVerified).toBe(true);
  });

  it("mot de passe oublié pour une adresse inconnue : rien n'est envoyé, même réponse", async () => {
    const r = await call("/request-password-reset", { body: { email: `inconnu-${stamp}@exemple.fr` } });
    expect(r.status).toBe(200);
    await new Promise((ok) => setTimeout(ok, 200));
    expect(sent).toHaveLength(0);
  });

  it("lien email : connecte une fois, pas deux", async () => {
    const who = mk("lien");
    await call("/sign-in/magic-link", { body: { email: who, callbackURL: "/auth/suite" } });
    await waitMail();
    expect(sent[0].text).toContain("/auth/verifier?token=");
    const token = tokenIn(sent[0].text);
    const first = await call(`/magic-link/verify?token=${token}&callbackURL=/auth/suite&errorCallbackURL=/auth/verifier`);
    expect(first.status).toBe(302);
    expect(sessionCookie(first)).toBeTruthy();
    const second = await call(`/magic-link/verify?token=${token}&callbackURL=/auth/suite&errorCallbackURL=/auth/verifier`);
    expect(sessionCookie(second)).toBeUndefined();
  });

  it("inscription au nom d'autrui : le vrai propriétaire qui passe par le lien email efface le mot de passe de l'intrus", async () => {
    const victim = mk("victime");
    await call("/sign-up/email", { body: { email: victim, password: "mot de passe intrus", name: "" } });
    await waitMail();
    sent.length = 0;
    await call("/sign-in/magic-link", { body: { email: victim, callbackURL: "/auth/suite" } });
    await waitMail();
    const v = await call(`/magic-link/verify?token=${tokenIn(sent[0].text)}&callbackURL=/auth/suite`);
    expect(sessionCookie(v)).toBeTruthy();
    expect((await signIn(victim, "mot de passe intrus")).status).toBe(401);
  });

  it("après 10 échecs, le compte est bloqué 15 minutes, même avec le bon mot de passe", async () => {
    for (let i = 0; i < 10; i++) expect((await signIn(email, `faux-${i}`)).status).toBe(401);
    const locked = await signIn(email, "un tout nouveau secret");
    expect(locked.status).toBe(429);
    expect(locked.body?.code).toBe("COMPTE_BLOQUE");
  });

  it("le blocage ne révèle pas si une adresse a un compte", async () => {
    const nobody = `personne-${stamp}@exemple.fr`;
    for (let i = 0; i < 10; i++) expect((await signIn(nobody, `faux-${i}`)).status).toBe(401);
    expect((await signIn(nobody, "faux")).body?.code).toBe("COMPTE_BLOQUE");
  });

  it("limite par adresse IP : au-delà de 10 essais par minute, la connexion attend", async () => {
    const ip = `10.9.${stamp % 250}.${(stamp >> 8) % 250}`;
    for (let i = 0; i < 10; i++) expect((await signIn(`essai-${i}-${stamp}@exemple.fr`, "faux faux", ip)).status).toBe(401);
    const r = await signIn(`essai-x-${stamp}@exemple.fr`, "faux faux", ip);
    expect(r.status).toBe(429);
    expect(r.body?.code).toBeUndefined();
  });

  it("au plus 5 emails de connexion par adresse et par heure", async () => {
    const who = mk("plafond");
    for (let i = 0; i < 7; i++) await call("/sign-in/magic-link", { body: { email: who, callbackURL: "/auth/suite" } });
    await new Promise((ok) => setTimeout(ok, 300));
    expect(sent).toHaveLength(5);
  });

  it("comptes d'avant la migration : même mot de passe, et l'ancienne session devient une session Better Auth", async () => {
    const { db, schema } = await import("@/db");
    const { hashPassword } = await import("@/lib/password");
    const { sha256 } = await import("@/lib/crypto");
    const old = mk("ancien");
    // Comme après la migration 0013 : compte confirmé, empreinte scrypt recopiée dans auth_accounts.
    const [user] = await db.insert(schema.users).values({ email: old, emailVerified: true }).returning();
    await db.insert(schema.authAccounts).values({ userId: user.id, providerId: "credential", accountId: user.id, password: await hashPassword("ancien mot de passe") });
    expect((await signIn(old, "ancien mot de passe")).status).toBe(200);

    const legacy = `ancienne-session-${stamp}`;
    await db.insert(schema.legacySessions).values({ idHash: sha256(legacy), userId: user.id, expiresAt: new Date(Date.now() + 86400_000) });
    jar.set("gg_session", legacy);
    const { getCurrentUser } = await import("@/lib/auth");
    expect((await getCurrentUser())?.legacySession).toBe(true);

    const r = await call("/gritgrove/reprise-session", { body: {}, cookie: `gg_session=${legacy}` });
    expect(r.body?.ok).toBe(true);
    const me = await call("/get-session", { cookie: sessionCookie(r) });
    expect((me.body?.user as { id: string }).id).toBe(user.id);
    expect(await db.select().from(schema.legacySessions).where(eq(schema.legacySessions.userId, user.id))).toHaveLength(0);
  });

  it("changement depuis les réglages : ancien mot de passe exigé, autres appareils déconnectés, essais comptés", async () => {
    const { db, schema } = await import("@/db");
    const { hashPassword } = await import("@/lib/password");
    const who = mk("reglages");
    const [user] = await db.insert(schema.users).values({ email: who, emailVerified: true }).returning();
    await db.insert(schema.authAccounts).values({ userId: user.id, providerId: "credential", accountId: user.id, password: await hashPassword("premier secret long") });
    const phone = sessionCookie(await signIn(who, "premier secret long"));
    const laptop = sessionCookie(await signIn(who, "premier secret long"));

    const wrong = await call("/change-password", { body: { currentPassword: "pas le bon", newPassword: "second secret long", revokeOtherSessions: true }, cookie: laptop });
    expect(wrong.body?.code).toBe("INVALID_PASSWORD");
    const common = await call("/change-password", { body: { currentPassword: "premier secret long", newPassword: "azerty123", revokeOtherSessions: true }, cookie: laptop });
    expect(common.body?.code).toBe("MOT_DE_PASSE_REFUSE");
    const ok = await call("/change-password", { body: { currentPassword: "premier secret long", newPassword: "second secret long", revokeOtherSessions: true }, cookie: laptop });
    expect(ok.status).toBe(200);
    expect((await call("/get-session", { cookie: phone })).body).toBeNull();
    expect((await call("/get-session", { cookie: sessionCookie(ok) })).body).not.toBeNull();
    expect((await signIn(who, "second secret long")).status).toBe(200);

    const fresh = sessionCookie(await signIn(who, "second secret long"));
    for (let i = 0; i < 10; i++) await call("/change-password", { body: { currentPassword: `faux-${i}`, newPassword: "troisieme secret long" }, cookie: fresh });
    const locked = await call("/change-password", { body: { currentPassword: "second secret long", newPassword: "troisieme secret long" }, cookie: fresh });
    expect(locked.body?.code).toBe("COMPTE_BLOQUE");
  }, 30_000);

  it("une requête venue d'un autre site est refusée", async () => {
    const { getAuth } = await import("@/lib/auth");
    const res = await getAuth().handler(new Request(`${APP}/api/auth/sign-in/email`, {
      method: "POST",
      headers: { origin: "https://pirate.example", "content-type": "application/json", cookie: "gg.session_token=x", "x-forwarded-for": newIp() },
      body: JSON.stringify({ email: `pirate-${stamp}@exemple.fr`, password: "x" }),
    }));
    expect(res.status).toBe(403);
  });
});
