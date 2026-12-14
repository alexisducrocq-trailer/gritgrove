import "server-only";
import { and, asc, eq, gte, lte } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { db, schema } from "@/db";
import type { ProposedWorkout } from "@/db/schema";
import { EXTERNAL_PREFIX, type IcuActivity, type IcuEvent } from "./intervals";

/**
 * Plan gardé dans GritGrove quand intervals.icu n'est pas relié (marche, course sans montre...).
 * Les séances sont présentées comme des événements et des activités intervals.icu pour réutiliser les mêmes écrans.
 */
export async function saveLocalWorkouts(userId: string, workouts: ProposedWorkout[]) {
  for (const w of workouts) {
    const externalId = w.external_id?.startsWith(EXTERNAL_PREFIX) ? w.external_id : `${EXTERNAL_PREFIX}${randomUUID()}`;
    const values = { userId, externalId, date: w.date, sport: w.sport, name: w.name, description: w.description, durationMinutes: w.duration_minutes };
    await db.insert(schema.localWorkouts).values(values)
      .onConflictDoUpdate({ target: [schema.localWorkouts.userId, schema.localWorkouts.externalId], set: { date: w.date, sport: w.sport, name: w.name, description: w.description, durationMinutes: w.duration_minutes } });
  }
}

export async function localPlan(userId: string, from: string, to: string) {
  const rows = await db.select().from(schema.localWorkouts)
    .where(and(eq(schema.localWorkouts.userId, userId), gte(schema.localWorkouts.date, from), lte(schema.localWorkouts.date, to)))
    .orderBy(asc(schema.localWorkouts.date));
  const events: IcuEvent[] = rows.map((r, i) => ({
    id: -(i + 1), category: "WORKOUT", start_date_local: `${r.date}T00:00:00`, type: r.sport, name: r.name,
    description: r.description, moving_time: r.durationMinutes * 60, external_id: r.externalId,
    paired_activity_id: r.doneAt ? `local-${r.id}` : null, local_id: r.id,
  }));
  const acts: IcuActivity[] = rows.filter((r) => r.doneAt).map((r) => ({
    id: `local-${r.id}`, start_date_local: `${r.date}T12:00:00`, type: r.sport, name: r.name,
    moving_time: (r.doneMinutes ?? r.durationMinutes) * 60,
  }));
  return { events, acts, rows };
}

export async function hasLocalPlan(userId: string) {
  const [r] = await db.select({ id: schema.localWorkouts.id }).from(schema.localWorkouts).where(eq(schema.localWorkouts.userId, userId)).limit(1);
  return Boolean(r);
}

export async function setLocalDone(userId: string, id: string, done: boolean, minutes?: number) {
  await db.update(schema.localWorkouts)
    .set(done ? { doneAt: new Date(), doneMinutes: minutes ?? null } : { doneAt: null, doneMinutes: null })
    .where(and(eq(schema.localWorkouts.userId, userId), eq(schema.localWorkouts.id, id)));
}

/** Lignes de contexte pour le coach. */
export async function localPlanText(userId: string, from: string, to: string) {
  const { rows } = await localPlan(userId, from, to);
  if (!rows.length) return "Aucune séance validée pour l'instant.";
  return rows.map((r) => `${r.date} | ${r.sport} | "${r.name}" | ${r.durationMinutes}min | ${r.doneAt ? `faite${r.doneMinutes ? ` (${r.doneMinutes} min)` : ""}` : "pas encore faite"} | external_id ${r.externalId}`).join("\n");
}
