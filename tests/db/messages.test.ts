/**
 * Tests avec une vraie base PostgreSQL : lancés seulement si DATABASE_URL est défini
 * (c'est le cas dans les contrôles GitHub, qui démarrent une base vide et y appliquent les migrations).
 */
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const hasDb = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDb)("conversation avec le coach (base de données)", () => {
  let userId = "";

  beforeAll(async () => {
    const { db, schema } = await import("@/db");
    const [u] = await db.insert(schema.users).values({ email: `test-${Date.now()}@exemple.fr` }).returning();
    userId = u.id;
  });

  afterAll(async () => {
    const { db, schema } = await import("@/db");
    if (userId) await db.delete(schema.users).where(eq(schema.users.id, userId));
  });

  it("chaque réponse s'affiche juste après sa question, même si l'horloge du serveur retarde", async () => {
    const { saveExchange, getHistory } = await import("@/lib/coach/history");
    // Bug du 14 déc. 2026 : l'heure du serveur et celle de la base se mélangeaient.
    // On décale l'horloge du serveur d'une heure en arrière : l'ordre doit rester bon.
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() - 3600_000 });
    try {
      for (let i = 1; i <= 5; i++) await saveExchange(userId, `Question ${i}`, `Réponse ${i}`);
    } finally {
      vi.useRealTimers();
    }
    const h = await getHistory(userId);
    expect(h.map((m) => m.content)).toEqual([1, 2, 3, 4, 5].flatMap((i) => [`Question ${i}`, `Réponse ${i}`]));
    expect(h.map((m) => m.role)).toEqual(Array(5).fill(["user", "assistant"]).flat());
  });

  it("supprimer un compte efface ses messages", async () => {
    const { db, schema } = await import("@/db");
    const { saveExchange } = await import("@/lib/coach/history");
    const [u] = await db.insert(schema.users).values({ email: `test-suppr-${Date.now()}@exemple.fr` }).returning();
    await saveExchange(u.id, "Q", "R");
    await db.delete(schema.users).where(eq(schema.users.id, u.id));
    const left = await db.select().from(schema.messages).where(eq(schema.messages.userId, u.id));
    expect(left).toHaveLength(0);
  });
});
