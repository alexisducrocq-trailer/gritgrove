"use server";
import { revalidatePath } from "next/cache";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { touchActivity } from "@/lib/activity";
import { acceptDraft, discardDraft, dropWorkoutFromDraft, type AcceptResult } from "@/lib/coach/proposals";
import { IntervalsAuthError } from "@/lib/intervals";
import { DISAPPOINTMENT, SURVEY_SNOOZE_DAYS } from "@/lib/survey";
import { setLocalDone } from "@/lib/local-plan";

export async function acceptProposal(): Promise<AcceptResult> {
  const user = await requireUser();
  await touchActivity(user.id);
  try {
    const r = await acceptDraft(user.id);
    revalidatePath("/app");
    return r;
  } catch (e) {
    if (e instanceof IntervalsAuthError) return { ok: false, message: "La connexion à intervals.icu a expiré. Reconnecte-la puis valide à nouveau." };
    console.error("acceptProposal", e);
    return { ok: false, message: "intervals.icu n'a pas accepté l'envoi. Réessaie dans un instant." };
  }
}

export async function removeProposedWorkout(index: number) {
  const user = await requireUser();
  await dropWorkoutFromDraft(user.id, index);
  revalidatePath("/app");
}

export async function discardProposal() {
  const user = await requireUser();
  await discardDraft(user.id);
  revalidatePath("/app");
}

export async function saveSessionFeedback(activityId: string, activityDate: string, rpe: number | null, feel: number | null) {
  const user = await requireUser();
  const ok = (n: number | null, max: number) => n == null || (Number.isInteger(n) && n >= 1 && n <= max);
  if (!/^[\w-]{1,50}$/.test(activityId) || !/^\d{4}-\d{2}-\d{2}$/.test(activityDate) || !ok(rpe, 10) || !ok(feel, 5)) return;
  const skipped = rpe == null && feel == null;
  const values = { userId: user.id, activityId, activityDate, rpe, feel, skipped };
  await db.insert(schema.sessionFeedback).values(values)
    .onConflictDoUpdate({ target: [schema.sessionFeedback.userId, schema.sessionFeedback.activityId], set: { rpe, feel, skipped } });
  await touchActivity(user.id);
  revalidatePath("/app");
}

/** Réponses au questionnaire des deux semaines. `mode` : "send" | "later" | "never". */
export async function saveSurvey(formData: FormData) {
  const user = await requireUser();
  const mode = String(formData.get("mode") ?? "send");
  const now = new Date();
  if (mode === "later") {
    const snoozedUntil = new Date(now.getTime() + SURVEY_SNOOZE_DAYS * 86400_000);
    await db.insert(schema.surveyResponses).values({ userId: user.id, snoozedUntil })
      .onConflictDoUpdate({ target: schema.surveyResponses.userId, set: { snoozedUntil } });
  } else {
    const d = String(formData.get("disappointment") ?? "");
    const values = mode === "never"
      ? { disappointment: null, helps: null, missing: null, answeredAt: now }
      : {
        disappointment: d in DISAPPOINTMENT ? d : null,
        helps: String(formData.get("helps") ?? "").trim().slice(0, 2000) || null,
        missing: String(formData.get("missing") ?? "").trim().slice(0, 2000) || null,
        answeredAt: now,
      };
    await db.insert(schema.surveyResponses).values({ userId: user.id, ...values })
      .onConflictDoUpdate({ target: schema.surveyResponses.userId, set: values });
  }
  revalidatePath("/app");
}

/** Séance gardée dans GritGrove (sans montre) : l'athlète la coche quand elle est faite. */
export async function markLocalWorkout(id: string, done: boolean) {
  const user = await requireUser();
  if (!/^[0-9a-f-]{36}$/.test(id)) return;
  await setLocalDone(user.id, id, done);
  await touchActivity(user.id);
  revalidatePath("/app");
  revalidatePath("/app/plan");
}
