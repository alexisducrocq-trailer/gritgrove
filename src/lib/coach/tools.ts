import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { EXTERNAL_PREFIX, type IntervalsClient } from "../intervals";
import { activityLine, wellnessLine, eventLine } from "./context";
import { randomUUID } from "node:crypto";

const dateRe = /^\d{4}-\d{2}-\d{2}$/;
const DateStr = z.string().regex(dateRe);

const SPORT_TYPES = ["Run", "TrailRun", "Ride", "VirtualRide", "GravelRide", "MountainBikeRide", "Swim", "Walk", "Hike", "WeightTraining", "NordicSki", "Rowing", "Workout"] as const;

const schemas = {
  get_activities: z.object({ oldest: DateStr, newest: DateStr }),
  get_wellness: z.object({ oldest: DateStr, newest: DateStr }),
  get_calendar: z.object({ oldest: DateStr, newest: DateStr }),
  plan_workouts: z.object({
    workouts: z.array(z.object({
      date: DateStr,
      sport: z.enum(SPORT_TYPES),
      name: z.string().min(1).max(80),
      description: z.string().min(1).max(4000),
      duration_minutes: z.number().int().min(5).max(600),
      external_id: z.string().optional(),
    })).min(1).max(21),
  }),
  delete_workout: z.object({ event_id: z.number().int() }),
  save_athlete_note: z.object({ note: z.string().min(3).max(500) }),
};

export const TOOL_DEFS: Anthropic.Beta.BetaTool[] = [
  {
    name: "get_activities",
    description: "Liste les activités réalisées entre deux dates (YYYY-MM-DD), une ligne par activité. Le contexte contient déjà les 14 derniers jours : n'appelle cet outil que pour remonter plus loin.",
    input_schema: { type: "object", properties: { oldest: { type: "string" }, newest: { type: "string" } }, required: ["oldest", "newest"], additionalProperties: false },
  },
  {
    name: "get_wellness",
    description: "Données de forme et de santé jour par jour (CTL, ATL, forme, FC repos, HRV, sommeil, ressenti) entre deux dates.",
    input_schema: { type: "object", properties: { oldest: { type: "string" }, newest: { type: "string" } }, required: ["oldest", "newest"], additionalProperties: false },
  },
  {
    name: "get_calendar",
    description: "Événements du calendrier intervals.icu (séances prévues, courses, notes) entre deux dates, avec leur event_id et leur external_id.",
    input_schema: { type: "object", properties: { oldest: { type: "string" }, newest: { type: "string" } }, required: ["oldest", "newest"], additionalProperties: false },
  },
  {
    name: "plan_workouts",
    description: "Crée ou remplace des séances dans le calendrier intervals.icu de l'athlète. Pour remplacer une séance GritGrove existante, passe son external_id. La description suit la syntaxe structurée intervals.icu (une étape par ligne commençant par '- ').",
    input_schema: {
      type: "object",
      properties: {
        workouts: {
          type: "array",
          items: {
            type: "object",
            properties: {
              date: { type: "string", description: "YYYY-MM-DD" },
              sport: { type: "string", enum: [...SPORT_TYPES] },
              name: { type: "string" },
              description: { type: "string" },
              duration_minutes: { type: "integer" },
              external_id: { type: "string", description: "Uniquement pour remplacer une séance GritGrove existante" },
            },
            required: ["date", "sport", "name", "description", "duration_minutes"],
            additionalProperties: false,
          },
        },
      },
      required: ["workouts"],
      additionalProperties: false,
    },
  },
  {
    name: "delete_workout",
    description: "Supprime une séance créée par GritGrove (identifiée par son event_id). Refusé pour les séances créées par l'athlète.",
    input_schema: { type: "object", properties: { event_id: { type: "integer" } }, required: ["event_id"], additionalProperties: false },
  },
  {
    name: "save_athlete_note",
    description: "Enregistre une contrainte ou préférence durable de l'athlète (une phrase), relue à chaque conversation.",
    input_schema: { type: "object", properties: { note: { type: "string" } }, required: ["note"], additionalProperties: false },
  },
];

export type ToolCtx = { userId: string; icu: IntervalsClient | null; changedCalendar: boolean };

export async function runTool(name: string, rawInput: unknown, ctx: ToolCtx): Promise<string> {
  if (name === "save_athlete_note") {
    const { note } = schemas.save_athlete_note.parse(rawInput);
    const [p] = await db.select({ n: schema.profiles.coachNotes }).from(schema.profiles).where(eq(schema.profiles.userId, ctx.userId));
    const notes = [p?.n, `- ${note}`].filter(Boolean).join("\n").slice(-4000);
    await db.update(schema.profiles).set({ coachNotes: notes, updatedAt: new Date() }).where(eq(schema.profiles.userId, ctx.userId));
    return "Note enregistrée.";
  }
  const icu = ctx.icu;
  if (!icu) return "intervals.icu n'est pas connecté.";

  switch (name) {
    case "get_activities": {
      const i = schemas.get_activities.parse(rawInput);
      const acts = await icu.activities(i.oldest, i.newest);
      return acts.length ? acts.map(activityLine).join("\n") : "Aucune activité sur la période.";
    }
    case "get_wellness": {
      const i = schemas.get_wellness.parse(rawInput);
      const w = await icu.wellness(i.oldest, i.newest);
      return w.length ? w.map(wellnessLine).join("\n") : "Pas de données.";
    }
    case "get_calendar": {
      const i = schemas.get_calendar.parse(rawInput);
      const e = await icu.events(i.oldest, i.newest);
      return e.length ? e.map(eventLine).join("\n") : "Rien au calendrier.";
    }
    case "plan_workouts": {
      const { workouts } = schemas.plan_workouts.parse(rawInput);
      const events = workouts.map((w) => ({
        category: "WORKOUT",
        start_date_local: `${w.date}T00:00:00`,
        type: w.sport,
        name: w.name,
        description: w.description,
        moving_time: w.duration_minutes * 60,
        external_id: w.external_id?.startsWith(EXTERNAL_PREFIX) ? w.external_id : `${EXTERNAL_PREFIX}${randomUUID()}`,
      }));
      const saved = await icu.upsertEvents(events);
      ctx.changedCalendar = true;
      return `${saved.length} séance(s) écrite(s) dans intervals.icu :\n${saved.map(eventLine).join("\n")}`;
    }
    case "delete_workout": {
      const { event_id } = schemas.delete_workout.parse(rawInput);
      const today = new Date().toISOString().slice(0, 10);
      const horizon = new Date(Date.now() + 120 * 86400_000).toISOString().slice(0, 10);
      const evs = await icu.events(new Date(Date.now() - 30 * 86400_000).toISOString().slice(0, 10), horizon);
      const ev = evs.find((e) => e.id === event_id);
      if (!ev) return `Événement ${event_id} introuvable (recherché du ${today} moins 30 jours à +120 jours).`;
      if (!ev.external_id?.startsWith(EXTERNAL_PREFIX)) return "Refusé : cette séance a été créée par l'athlète. Demande-lui confirmation explicite avant toute modification.";
      await icu.deleteEvent(event_id);
      ctx.changedCalendar = true;
      return `Séance ${event_id} supprimée.`;
    }
    default:
      return `Outil inconnu : ${name}`;
  }
}
