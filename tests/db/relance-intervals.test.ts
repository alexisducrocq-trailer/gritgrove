/** Avec une vraie base (DATABASE_URL) : qui reçoit la relance intervals.icu, et une seule fois. */
import { inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const { sendEmail } = vi.hoisted(() => ({ sendEmail: vi.fn(async (mail: { to: string; replyTo?: string }) => { void mail; }) }));
vi.mock("@/lib/email", async (original) => ({ ...(await original<typeof import("@/lib/email")>()), sendEmail }));

describe.skipIf(!process.env.DATABASE_URL)("relance des inscrits sans intervals.icu", () => {
  const stamp = Date.now();
  const mail = (k: string) => `relance-${k}-${stamp}@exemple.fr`;
  const ids: string[] = [];
  const sentTo = () => sendEmail.mock.calls.map(([m]) => m.to).filter((to) => to.includes(`-${stamp}@`)).sort();

  beforeAll(async () => {
    const { db, schema } = await import("@/db");
    const add = async (k: string, values: Partial<typeof schema.users.$inferInsert> = {}) => {
      const [u] = await db.insert(schema.users).values({ email: mail(k), emailVerified: true, ...values }).returning();
      ids.push(u.id);
      return u.id;
    };
    await add("sansprofil");
    const actif = await add("actif", { consentHealthAt: new Date() });
    const relie = await add("relie", { consentHealthAt: new Date() });
    const expire = await add("expire", { consentHealthAt: new Date() });
    const retire = await add("retire");
    await add("bloque", { blockedAt: new Date() });
    await add("sansrappel", { remindersEnabled: false });
    await add("nonconfirme", { emailVerified: false });
    await db.insert(schema.profiles).values([actif, relie, expire, retire].map((userId) => ({ userId })));
    await db.insert(schema.intervalsConnections).values([
      { userId: relie, method: "oauth", athleteId: "i1", secretEnc: "x" },
      { userId: expire, method: "oauth", athleteId: "i2", secretEnc: "x", status: "expired" },
    ]);
  });
  afterAll(async () => {
    const { db, schema } = await import("@/db");
    await db.delete(schema.users).where(inArray(schema.users.id, ids));
  });

  it("un envoi refusé laisse la personne dans la liste", async () => {
    const { inviteRecipients, sendIntervalsInvites } = await import("@/lib/relance-intervals");
    const before = (await inviteRecipients()).length;
    sendEmail.mockRejectedValue(new Error("Brevo 500"));
    expect(await sendIntervalsInvites("alexis@exemple.fr")).toEqual({ sent: 0, failed: before });
    expect(await inviteRecipients()).toHaveLength(before);
    sendEmail.mockReset();
  });

  it("un email séparé aux seules personnes concernées, sans doublon même en cas de double clic", async () => {
    const { sendIntervalsInvites } = await import("@/lib/relance-intervals");
    await Promise.all([sendIntervalsInvites("alexis@exemple.fr"), sendIntervalsInvites("alexis@exemple.fr")]);
    await sendIntervalsInvites("alexis@exemple.fr");
    expect(sentTo()).toEqual([mail("actif"), mail("sansprofil")]);
    expect(sendEmail.mock.calls.every(([m]) => m.replyTo === "alexis@exemple.fr")).toBe(true);
  });

  it("dit pourquoi les autres ne sont pas relancés", async () => {
    const { inviteSkipped } = await import("@/lib/relance-intervals");
    const reasons = Object.fromEntries((await inviteSkipped()).map((r) => [r.email, r.reason]));
    expect(reasons[mail("retire")]).toBe("a retiré son accord santé");
    expect(reasons[mail("bloque")]).toBe("compte bloqué");
    expect(reasons[mail("sansrappel")]).toBe("a désactivé les rappels");
    expect(reasons[mail("nonconfirme")]).toBe("adresse jamais confirmée");
    expect(reasons[mail("actif")]).toBe("déjà relancé");
    expect(reasons[mail("relie")]).toBeUndefined();
  });
});
