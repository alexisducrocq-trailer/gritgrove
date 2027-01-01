/** Avec une vraie base et un faux intervals.icu : filtre à l'envoi, alerte à la relecture, correction des séances à venir. */
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

type Ev = { id: number; description: string; external_id?: string; start_date_local: string; name?: string; [k: string]: unknown };
const day = (n: number) => new Date(Date.now() + n * 86400_000).toISOString().slice(0, 10);
const BAD = "Echauffement\n- 20m 55-62% (179-202w)\n\n- 4h 62-72% (202-235w) cotes max 80% (261w)";

describe.skipIf(!process.env.DATABASE_URL)("cibles des séances envoyées", () => {
  let server: Server, userId = "", watts = 219;
  let events: Ev[] = [];
  const writes: string[] = [];

  beforeAll(async () => {
    server = createServer((req, res) => {
      let body = "";
      req.on("data", (c) => (body += c)).on("end", () => {
        const url = new URL(req.url!, "http://x");
        if (req.method === "POST") events.push(...JSON.parse(body).map((e: Ev, i: number) => ({ ...e, id: 100 + i })));
        if (req.method === "PUT") {
          const id = Number(url.pathname.split("/").pop());
          writes.push(String(id));
          events = events.map((e) => (e.id === id ? { ...e, ...JSON.parse(body) } : e));
        }
        const steps = (e: Ev) => e.description.split("\n").filter((l) => l.startsWith("-")).map((l) => ({ _power: { value: l.includes("4h") ? watts : 191, units: "w" } }));
        res.setHeader("content-type", "application/json");
        res.end(JSON.stringify(events.map((e) => ({ ...e, workout_doc: url.searchParams.get("resolve") ? { ftp: 327, steps: steps(e) } : undefined }))));
      });
    });
    await new Promise<void>((r) => server.listen(0, r));
    process.env.INTERVALS_API_URL = `http://localhost:${(server.address() as AddressInfo).port}`;
    process.env.APP_ENCRYPTION_KEY ??= Buffer.alloc(32, 1).toString("base64");
    const { db, schema } = await import("@/db");
    const [u] = await db.insert(schema.users).values({ email: `cibles-${Date.now()}@exemple.fr` }).returning();
    userId = u.id;
    const { saveConnection } = await import("@/lib/intervals");
    await saveConnection(userId, { method: "oauth", athleteId: "i1", secret: "jeton" });
  });
  afterAll(async () => {
    const { db, schema } = await import("@/db");
    await db.delete(schema.users).where(eq(schema.users.id, userId));
    server.close();
  });

  const propose = async () => {
    const { acceptDraft, saveDraft } = await import("@/lib/coach/proposals");
    await saveDraft(userId, "Ta semaine", [{ date: day(2), sport: "Ride", name: "Sortie longue", description: BAD, duration_minutes: 260 }], []);
    return acceptDraft(userId);
  };
  const lastNote = async () => {
    const { db, schema } = await import("@/db");
    const rows = await db.select().from(schema.messages).where(eq(schema.messages.userId, userId)).orderBy(schema.messages.createdAt);
    return rows[rows.length - 1].content;
  };

  it("envoie une seule cible par bloc, sans alerte si les watts relus sont bons", async () => {
    expect(await propose()).toMatchObject({ ok: true, written: 1 });
    expect(events[0].description.split("\n").filter((l) => l.startsWith("-"))).toEqual(["- 20m 55-62%", "- 4h 62-72%"]);
    expect(await lastNote()).not.toContain("Attention");
  });

  it("prévient l'athlète si intervals.icu retient d'autres watts", async () => {
    events = []; watts = 261;
    expect(await propose()).toMatchObject({ ok: true });
    expect(await lastNote()).toContain("« Sortie longue » ne correspondent pas");
    watts = 219;
  });

  it("corrige les séances GritGrove à venir, et elles seules", async () => {
    const { fixPlannedSessions, plannedIssues } = await import("@/lib/planned-targets");
    const base = { category: "WORKOUT", type: "Ride", moving_time: 15600, description: BAD };
    events = [
      { ...base, id: 1, name: "À venir", external_id: "gritgrove-1", start_date_local: `${day(3)}T00:00:00` },
      { ...base, id: 2, name: "Passée", external_id: "gritgrove-2", start_date_local: `${day(-3)}T00:00:00` },
      { ...base, id: 3, name: "Déjà faite", external_id: "gritgrove-3", start_date_local: `${day(1)}T00:00:00`, paired_activity_id: "i9" },
      { ...base, id: 4, name: "Créée par l'athlète", start_date_local: `${day(3)}T00:00:00` },
      { ...base, id: 5, name: "Correcte", external_id: "gritgrove-5", start_date_local: `${day(3)}T00:00:00`, description: "- 20m 55-62%\n\n- 4h 62-72%" },
    ];
    writes.length = 0;
    expect((await plannedIssues()).issues.map((i) => i.name)).toEqual(["À venir"]);
    expect(writes).toEqual([]);
    expect(await fixPlannedSessions()).toEqual({ fixed: 1, failed: 0 });
    expect(writes).toEqual(["1"]);
    expect(events[0]).toMatchObject({ name: "À venir", moving_time: 15600, external_id: "gritgrove-1" });
    expect((await plannedIssues()).issues).toEqual([]);
  });
});
