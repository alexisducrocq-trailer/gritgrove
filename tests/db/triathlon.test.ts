/** Avec une vraie base (DATABASE_URL) : la proposition du coach, de l'outil jusqu'au plan validé. */
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const WEEK = ["2026-12-28", "2026-12-31", "2027-01-02", "2027-01-03"];
const workout = (date: string, sport = "Run", extra = {}) => ({ date, sport, name: "Séance", description: "Echauffement\n- 8m Z2", duration_minutes: 45, ...extra });

describe.skipIf(!process.env.DATABASE_URL)("proposition avec séance régulière déclarée", () => {
  const ids: Record<string, string> = {};
  beforeAll(async () => {
    const { db, schema } = await import("@/db");
    for (const sport of ["triathlon", "course"]) {
      const [u] = await db.insert(schema.users).values({ email: `tri-${sport}-${Date.now()}@exemple.fr` }).returning();
      ids[sport] = u.id;
      await db.insert(schema.profiles).values({ userId: u.id, sport, equipment: { watch: "montre", homeTrainer: true, treadmill: false, hills: "aucun", closedCircuit: false, clubSessions: "piscine le mardi midi" } });
    }
  });
  afterAll(async () => {
    const { db, schema } = await import("@/db");
    for (const id of Object.values(ids)) await db.delete(schema.users).where(eq(schema.users.id, id));
  });

  it("rappelle la piscine au coach d'un triathlète, pas à celui d'un coureur", async () => {
    const { runTool } = await import("@/lib/coach/tools");
    const call = (sport: string, workouts: unknown[]) => runTool("propose_plan", { summary: "Ta semaine", workouts }, { userId: ids[sport], icu: null, proposalChanged: false });
    expect(await call("triathlon", WEEK.map((d) => workout(d)))).toContain("2026-12-29");
    expect(await call("course", WEEK.map((d) => workout(d)))).toMatch(/dans ta réponse\.$/);
    expect(await call("triathlon", [...WEEK.map((d) => workout(d)), workout("2026-12-29", "Swim", { fixed: true })])).toMatch(/dans ta réponse\.$/);
  });

  it("la piscine est dans le plan validé, et le texte pour la montre n'est pas modifié", async () => {
    const { acceptDraft, getDraft } = await import("@/lib/coach/proposals");
    const { localPlan } = await import("@/lib/local-plan");
    expect((await getDraft(ids.triathlon))?.workouts.find((w) => w.sport === "Swim")?.fixed).toBe(true);
    expect(await acceptDraft(ids.triathlon)).toMatchObject({ ok: true, written: 5 });
    const { events } = await localPlan(ids.triathlon, "2026-12-28", "2027-01-03");
    expect(events.find((e) => e.type === "Swim")).toMatchObject({ start_date_local: "2026-12-29T00:00:00", description: "Echauffement\n- 8m Z2" });
  });
});
