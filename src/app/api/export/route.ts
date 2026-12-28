import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCurrentUser, hasPassword } from "@/lib/auth";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "non connecté" }, { status: 401 });
  const [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.userId, user.id));
  const [conn] = await db.select({ method: schema.intervalsConnections.method, athleteId: schema.intervalsConnections.athleteId, createdAt: schema.intervalsConnections.createdAt })
    .from(schema.intervalsConnections).where(eq(schema.intervalsConnections.userId, user.id));
  const messages = await db.select({ role: schema.messages.role, content: schema.messages.content, createdAt: schema.messages.createdAt })
    .from(schema.messages).where(eq(schema.messages.userId, user.id));
  const usage = await db.select({ model: schema.aiUsage.model, inputTokens: schema.aiUsage.inputTokens, outputTokens: schema.aiUsage.outputTokens, createdAt: schema.aiUsage.createdAt })
    .from(schema.aiUsage).where(eq(schema.aiUsage.userId, user.id));
  const contacts = await db.select({ message: schema.coachContactRequests.message, createdAt: schema.coachContactRequests.createdAt })
    .from(schema.coachContactRequests).where(eq(schema.coachContactRequests.userId, user.id));
  const sessionFeedback = await db.select({ activityId: schema.sessionFeedback.activityId, date: schema.sessionFeedback.activityDate, rpe: schema.sessionFeedback.rpe, feel: schema.sessionFeedback.feel, createdAt: schema.sessionFeedback.createdAt })
    .from(schema.sessionFeedback).where(eq(schema.sessionFeedback.userId, user.id));
  const betaFeedback = await db.select({ page: schema.betaFeedback.page, message: schema.betaFeedback.message, createdAt: schema.betaFeedback.createdAt, status: schema.betaFeedback.status, adminNote: schema.betaFeedback.adminNote, reply: schema.betaFeedback.reply, repliedAt: schema.betaFeedback.repliedAt })
    .from(schema.betaFeedback).where(eq(schema.betaFeedback.userId, user.id));
  const zoneTests = await db.select({ sport: schema.zoneTests.sport, status: schema.zoneTests.status, plannedDate: schema.zoneTests.plannedDate, testedOn: schema.zoneTests.testedOn, source: schema.zoneTests.source, lthr: schema.zoneTests.lthr, maxHr: schema.zoneTests.maxHr, thresholdPaceSec: schema.zoneTests.thresholdPaceSec, ftp: schema.zoneTests.ftp })
    .from(schema.zoneTests).where(eq(schema.zoneTests.userId, user.id));
  const survey = await db.select({ disappointment: schema.surveyResponses.disappointment, helps: schema.surveyResponses.helps, missing: schema.surveyResponses.missing, answeredAt: schema.surveyResponses.answeredAt, snoozedUntil: schema.surveyResponses.snoozedUntil })
    .from(schema.surveyResponses).where(eq(schema.surveyResponses.userId, user.id));
  const localWorkouts = await db.select({ date: schema.localWorkouts.date, sport: schema.localWorkouts.sport, name: schema.localWorkouts.name, description: schema.localWorkouts.description, durationMinutes: schema.localWorkouts.durationMinutes, doneAt: schema.localWorkouts.doneAt, doneMinutes: schema.localWorkouts.doneMinutes })
    .from(schema.localWorkouts).where(eq(schema.localWorkouts.userId, user.id));
  const body = JSON.stringify({ exportedAt: new Date(), account: { email: user.email, createdAt: user.createdAt, consentHealthAt: user.consentHealthAt, intervalsInviteAt: user.intervalsInviteAt, passwordSet: await hasPassword(user.id) }, profile, intervalsConnection: conn ?? null, messages, usage, contacts, sessionFeedback, betaFeedback, survey, zoneTests, localWorkouts }, null, 2);
  return new NextResponse(body, {
    headers: { "content-type": "application/json; charset=utf-8", "content-disposition": 'attachment; filename="gritgrove-mes-donnees.json"' },
  });
}
