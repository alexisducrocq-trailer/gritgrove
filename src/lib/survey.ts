import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";

/** Délai avant de proposer le questionnaire, et délai de relance après « Plus tard ». */
export const SURVEY_AFTER_DAYS = 14;
export const SURVEY_SNOOZE_DAYS = 4;

export const DISAPPOINTMENT: Record<string, string> = {
  tres: "Très déçu",
  un_peu: "Un peu déçu",
  pas: "Pas déçu",
};

/** Le questionnaire s'affiche après deux semaines, tant qu'il n'a ni réponse ni report en cours. */
export async function shouldShowSurvey(userId: string, createdAt: Date, now = new Date()) {
  if (now.getTime() - createdAt.getTime() < SURVEY_AFTER_DAYS * 86400_000) return false;
  const [row] = await db.select().from(schema.surveyResponses).where(eq(schema.surveyResponses.userId, userId));
  if (!row) return true;
  if (row.answeredAt) return false;
  return !row.snoozedUntil || row.snoozedUntil < now;
}
