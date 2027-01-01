import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { db, schema } from "@/db";
import type { ProposedWorkout } from "@/db/schema";
import { EXTERNAL_PREFIX, IntervalsClient } from "../intervals";
import { saveLocalWorkouts } from "../local-plan";
import { cleanSessionText } from "../session-targets";
import { sendAndCheck } from "../planned-targets";

export type Proposal = typeof schema.planProposals.$inferSelect;

export async function getDraft(userId: string): Promise<Proposal | null> {
  const [p] = await db.select().from(schema.planProposals)
    .where(and(eq(schema.planProposals.userId, userId), eq(schema.planProposals.status, "draft")))
    .orderBy(desc(schema.planProposals.updatedAt)).limit(1);
  return p ?? null;
}

/** Une seule proposition en attente par athlète : la nouvelle remplace l'ancienne. */
export async function saveDraft(userId: string, summary: string, workouts: ProposedWorkout[], removals: { event_id: number; label: string }[]) {
  // Nettoyé dès la proposition : l'athlète valide exactement ce qui partira sur sa montre.
  const sorted = workouts.map((w) => ({ ...w, description: cleanSessionText(w.description) })).sort((a, b) => a.date.localeCompare(b.date));
  const existing = await getDraft(userId);
  if (existing) {
    await db.update(schema.planProposals)
      .set({ summary, workouts: sorted, removals, updatedAt: new Date() })
      .where(eq(schema.planProposals.id, existing.id));
  } else {
    await db.insert(schema.planProposals).values({ userId, summary, workouts: sorted, removals });
  }
}

export async function dropWorkoutFromDraft(userId: string, index: number) {
  const d = await getDraft(userId);
  if (!d) return;
  const workouts = d.workouts.filter((_, i) => i !== index);
  if (!workouts.length && !d.removals.length) {
    await db.update(schema.planProposals).set({ status: "discarded", updatedAt: new Date() }).where(eq(schema.planProposals.id, d.id));
  } else {
    await db.update(schema.planProposals).set({ workouts, updatedAt: new Date() }).where(eq(schema.planProposals.id, d.id));
  }
}

export async function discardDraft(userId: string) {
  const d = await getDraft(userId);
  if (d) await db.update(schema.planProposals).set({ status: "discarded", updatedAt: new Date() }).where(eq(schema.planProposals.id, d.id));
}

export type AcceptResult = { ok: true; written: number; removed: number; local?: boolean } | { ok: false; message: string };

export async function acceptDraft(userId: string): Promise<AcceptResult> {
  const d = await getDraft(userId);
  if (!d) return { ok: false, message: "Aucune proposition en attente." };
  const icu = await IntervalsClient.forUser(userId);
  if (!icu) {
    // Pas de montre reliée : le plan est gardé dans GritGrove, l'athlète coche ses séances lui-même.
    await saveLocalWorkouts(userId, d.workouts);
    await db.update(schema.planProposals)
      .set({ status: "accepted", acceptedAt: new Date(), updatedAt: new Date() })
      .where(eq(schema.planProposals.id, d.id));
    await db.insert(schema.messages).values({
      userId, role: "user",
      content: `[Proposition validée : ${d.workouts.length} séance(s) gardée(s) dans GritGrove, sans montre reliée.]`,
    });
    return { ok: true, written: d.workouts.length, removed: 0, local: true };
  }

  const events = d.workouts.map((w) => ({
    category: "WORKOUT",
    start_date_local: `${w.date}T00:00:00`,
    type: w.sport,
    name: w.name,
    description: cleanSessionText(w.description), // proposition enregistrée avant le filtre
    moving_time: w.duration_minutes * 60,
    external_id: w.external_id?.startsWith(EXTERNAL_PREFIX) ? w.external_id : `${EXTERNAL_PREFIX}${randomUUID()}`,
  }));
  const wrong = events.length ? await sendAndCheck(icu, events) : [];
  for (const r of d.removals) await icu.deleteEvent(r.event_id).catch(() => undefined);

  await db.update(schema.planProposals)
    .set({ status: "accepted", acceptedAt: new Date(), updatedAt: new Date() })
    .where(eq(schema.planProposals.id, d.id));
  await db.insert(schema.messages).values({
    userId, role: "user",
    content: `[Proposition validée : ${events.length} séance(s) écrite(s) dans le calendrier${d.removals.length ? `, ${d.removals.length} retirée(s)` : ""}.${wrong.length ? ` Attention : dans intervals.icu, les watts de ${wrong.map((n) => `« ${n} »`).join(", ")} ne correspondent pas à la séance prévue. Suis la description de la séance, pas la cible du compteur, et signale-le avec le bouton « Avis ».` : ""}]`,
  });
  return { ok: true, written: events.length, removed: d.removals.length };
}
