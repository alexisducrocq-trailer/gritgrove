import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { ZoneSport } from "./zones";
import { paceText } from "./zones";

export type ZoneTest = typeof schema.zoneTests.$inferSelect;

/** Sports pour lesquels on édite un document de zones, d'après le profil. */
export function zoneSportsFor(sport: string | null | undefined): ZoneSport[] {
  if (sport === "velo") return ["velo"];
  if (sport === "triathlon") return ["course", "velo"];
  return ["course"];
}

export async function zoneState(userId: string, sport: ZoneSport) {
  const rows = await db.select().from(schema.zoneTests)
    .where(and(eq(schema.zoneTests.userId, userId), eq(schema.zoneTests.sport, sport)))
    .orderBy(desc(schema.zoneTests.updatedAt));
  return {
    current: rows.find((r) => r.status === "done") ?? null,
    planned: rows.find((r) => r.status === "planned") ?? null,
  };
}

/** Prochain test programmé, tous sports confondus. */
export async function nextPlannedTest(userId: string) {
  const [r] = await db.select().from(schema.zoneTests)
    .where(and(eq(schema.zoneTests.userId, userId), eq(schema.zoneTests.status, "planned")))
    .orderBy(schema.zoneTests.plannedDate).limit(1);
  return r ?? null;
}

export async function scheduleTest(userId: string, sport: ZoneSport, date: string, protocol: string) {
  const { planned } = await zoneState(userId, sport);
  if (planned) {
    await db.update(schema.zoneTests).set({ plannedDate: date, protocol, updatedAt: new Date() }).where(eq(schema.zoneTests.id, planned.id));
  } else {
    await db.insert(schema.zoneTests).values({ userId, sport, plannedDate: date, protocol });
  }
}

export async function cancelTest(userId: string, sport: ZoneSport) {
  await db.update(schema.zoneTests).set({ status: "cancelled", updatedAt: new Date() })
    .where(and(eq(schema.zoneTests.userId, userId), eq(schema.zoneTests.sport, sport), eq(schema.zoneTests.status, "planned")));
}

export async function recordResults(userId: string, sport: ZoneSport, v: {
  testedOn: string; source: "test" | "course" | "intervals"; lthr?: number; maxHr?: number; thresholdPaceSec?: number; ftp?: number;
}) {
  const { planned } = await zoneState(userId, sport);
  const values = {
    status: "done", testedOn: v.testedOn, source: v.source,
    lthr: v.lthr ?? null, maxHr: v.maxHr ?? null, thresholdPaceSec: v.thresholdPaceSec ?? null, ftp: v.ftp ?? null, updatedAt: new Date(),
  };
  if (planned && v.source === "test") await db.update(schema.zoneTests).set(values).where(eq(schema.zoneTests.id, planned.id));
  else await db.insert(schema.zoneTests).values({ userId, sport, ...values });
}

/** Résumé pour le contexte du coach. */
export async function zoneTestsText(userId: string): Promise<string> {
  const rows = await db.select().from(schema.zoneTests).where(eq(schema.zoneTests.userId, userId)).orderBy(desc(schema.zoneTests.updatedAt)).limit(6);
  const live = rows.filter((r) => r.status !== "cancelled");
  if (!live.length) return "Aucun test programmé ni réalisé. Le document « Mes zones » de l'athlète affiche les repères sans valeurs chiffrées.";
  return live.map((r) => r.status === "planned"
    ? `${r.sport} : test programmé le ${r.plannedDate} (${r.protocol ?? "protocole standard"})`
    : `${r.sport} : seuils retenus le ${r.testedOn} (source ${r.source}) : ${[r.lthr ? `FC seuil ${r.lthr}` : "", r.maxHr ? `FC max ${r.maxHr}` : "", r.thresholdPaceSec ? `allure seuil ${paceText(r.thresholdPaceSec)}` : "", r.ftp ? `FTP ${r.ftp} W` : ""].filter(Boolean).join(", ")}`).join("\n");
}
