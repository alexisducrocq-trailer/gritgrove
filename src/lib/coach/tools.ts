import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { EXTERNAL_PREFIX, type IntervalsClient } from "../intervals";
import { activityLine, wellnessLine, eventLine } from "./context";
import { saveDraft } from "./proposals";

const dateRe = /^\d{4}-\d{2}-\d{2}$/;
const DateStr = z.string().regex(dateRe);

const SPORT_TYPES = ["Run", "TrailRun", "Ride", "VirtualRide", "GravelRide", "MountainBikeRide", "Swim", "Walk", "Hike", "WeightTraining", "NordicSki", "Rowing", "Workout"] as const;

const schemas = {
  get_activities: z.object({ oldest: DateStr, newest: DateStr }),
  get_wellness: z.object({ oldest: DateStr, newest: DateStr }),
  get_calendar: z.object({ oldest: DateStr, newest: DateStr }),
  propose_plan: z.object({
    summary: z.string().min(3).max(1500),
    workouts: z.array(z.object({
      date: DateStr,
      sport: z.enum(SPORT_TYPES),
      name: z.string().min(1).max(80),
      description: z.string().min(1).max(4000),
      duration_minutes: z.number().int().min(5).max(600),
      external_id: z.string().optional(),
    })).max(28),
    remove_event_ids: z.array(z.number().int()).max(28).optional(),
  }),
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
    name: "propose_plan",
    description: "Propose des séances à l'athlète. Rien n'est écrit dans son calendrier tant qu'il n'a pas validé dans l'app. Chaque appel REMPLACE la proposition en attente : donne toujours la liste complète des séances proposées. Pour modifier une séance GritGrove déjà validée, reprends son external_id. remove_event_ids liste les séances GritGrove déjà validées à retirer du calendrier. La description suit la syntaxe structurée intervals.icu (une étape par ligne commençant par '- ').",
    input_schema: {
      type: "object",
      properties: {
        summary: { type: "string", description: "Deux ou trois phrases à l'athlète : intention de la période et logique de la proposition." },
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
              external_id: { type: "string", description: "Uniquement pour remplacer une séance GritGrove déjà validée" },
            },
            required: ["date", "sport", "name", "description", "duration_minutes"],
            additionalProperties: false,
          },
        },
        remove_event_ids: { type: "array", items: { type: "integer" } },
      },
      required: ["summary", "workouts"],
      additionalProperties: false,
    },
  },
  {
    name: "save_athlete_note",
    description: "Enregistre une contrainte ou préférence durable de l'athlète (une phrase), relue à chaque conversation.",
    input_schema: { type: "object", properties: { note: { type: "string" } }, required: ["note"], additionalProperties: false },
  },
];

export type ToolCtx = { userId: string; icu: IntervalsClient | null; proposalChanged: boolean };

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
    case "propose_plan": {
      const i = schemas.propose_plan.parse(rawInput);
      let removals: { event_id: number; label: string }[] = [];
      if (i.remove_event_ids?.length) {
        const from = new Date(Date.now() - 7 * 86400_000).toISOString().slice(0, 10);
        const to = new Date(Date.now() + 180 * 86400_000).toISOString().slice(0, 10);
        const evs = await icu.events(from, to);
        for (const id of i.remove_event_ids) {
          const ev = evs.find((e) => e.id === id);
          if (!ev) return `Événement ${id} introuvable : proposition non enregistrée.`;
          if (!ev.external_id?.startsWith(EXTERNAL_PREFIX)) return `Refusé : l'événement ${id} a été créé par l'athlète, tu ne peux pas le retirer. Proposition non enregistrée.`;
          removals.push({ event_id: id, label: `${ev.start_date_local.slice(0, 10)} ${ev.name ?? ev.type ?? ""}`.trim() });
        }
      }
      if (!i.workouts.length && !removals.length) return "Proposition vide : rien n'a été enregistré.";
      removals = removals.slice(0, 28);
      await saveDraft(ctx.userId, i.summary, i.workouts, removals);
      ctx.proposalChanged = true;
      return `Proposition enregistrée (${i.workouts.length} séance(s), ${removals.length} retrait(s)). Elle s'affiche dans l'app ; l'athlète peut la commenter ou la valider. Ne la recopie pas en entier dans ta réponse.`;
    }
    default:
      return `Outil inconnu : ${name}`;
  }
}
