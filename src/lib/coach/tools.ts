import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { EXTERNAL_PREFIX, type IntervalsClient } from "../intervals";
import { activityLine, wellnessLine, eventLine } from "./context";
import { saveDraft } from "./proposals";
import { localPlan } from "../local-plan";
import { cancelTest, recordResults, scheduleTest } from "../zone-tests";
import { parsePace } from "../zones";
import { missingRegularDates, swims } from "../triathlon";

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
      fixed: z.boolean().optional(),
    })).max(28),
    remove_event_ids: z.array(z.number().int()).max(28).optional(),
  }),
  save_athlete_note: z.object({ note: z.string().min(3).max(500) }),
  schedule_zone_test: z.object({ sport: z.enum(["course", "velo"]), date: DateStr, protocol: z.string().min(3).max(300) }),
  cancel_zone_test: z.object({ sport: z.enum(["course", "velo"]) }),
  record_zone_results: z.object({
    sport: z.enum(["course", "velo"]), tested_on: DateStr, source: z.enum(["test", "course", "intervals"]),
    lthr: z.number().int().min(90).max(220).optional(), max_hr: z.number().int().min(120).max(230).optional(),
    threshold_pace: z.string().max(10).optional(), ftp: z.number().int().min(50).max(600).optional(),
  }),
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

TOOL_DEFS.push(
  {
    name: "schedule_zone_test",
    description: "Programme (ou déplace) le test de zones de l'athlète. Il s'affiche en évidence dans l'app avec un compte à rebours et les conseils de préparation. Appelle-le en même temps que propose_plan qui contient la séance de test.",
    input_schema: { type: "object", properties: {
      sport: { type: "string", enum: ["course", "velo"] }, date: { type: "string", description: "YYYY-MM-DD" },
      protocol: { type: "string", description: "Protocole en une phrase, ex. « 30 min à effort maximal régulier après 15 min d'échauffement »" },
    }, required: ["sport", "date", "protocol"], additionalProperties: false },
  },
  {
    name: "cancel_zone_test",
    description: "Annule le test de zones programmé pour ce sport (blessure, maladie, report sans date).",
    input_schema: { type: "object", properties: { sport: { type: "string", enum: ["course", "velo"] } }, required: ["sport"], additionalProperties: false },
  },
  {
    name: "record_zone_results",
    description: "Enregistre les seuils retenus après un test (source test), une course récente (source course) ou des réglages intervals.icu jugés fiables (source intervals). Le document « Mes zones » de l'athlète se remplit alors avec ses valeurs.",
    input_schema: { type: "object", properties: {
      sport: { type: "string", enum: ["course", "velo"] }, tested_on: { type: "string", description: "YYYY-MM-DD" },
      source: { type: "string", enum: ["test", "course", "intervals"] },
      lthr: { type: "integer", description: "FC seuil en bpm" }, max_hr: { type: "integer", description: "FC max en bpm si connue" },
      threshold_pace: { type: "string", description: "Allure seuil course, format m:ss par km, ex. 4:50" }, ftp: { type: "integer", description: "FTP vélo en watts" },
    }, required: ["sport", "tested_on", "source"], additionalProperties: false },
  },
);

/**
 * Outils proposés au coach. Triathlon et natation : propose_plan accepte en plus « fixed » (séance régulière déclarée).
 * Les autres sports reçoivent exactement TOOL_DEFS.
 */
export function toolDefsFor(sport: string | null | undefined): Anthropic.Beta.BetaTool[] {
  if (!swims(sport)) return TOOL_DEFS;
  const defs = structuredClone(TOOL_DEFS);
  const plan = defs.find((t) => t.name === "propose_plan")!;
  const workouts = (plan.input_schema.properties as { workouts: { items: { properties: Record<string, unknown> } } }).workouts;
  workouts.items.properties.fixed = { type: "boolean", description: "true pour une séance régulière déjà prévue par l'athlète (club, piscine...), affichée « déjà prévue » dans l'app" };
  return defs;
}

export type ToolCtx = { userId: string; icu: IntervalsClient | null; proposalChanged: boolean };

/** Rappel au coach si une séance régulière déclarée manque dans la semaine proposée (triathlon et natation seulement). */
async function regularSessionHint(ctx: ToolCtx, dates: string[]): Promise<string> {
  const [p] = await db.select({ sport: schema.profiles.sport, equipment: schema.profiles.equipment }).from(schema.profiles).where(eq(schema.profiles.userId, ctx.userId));
  if (!p || !missingRegularDates(p, dates).length) return "";
  const sorted = [...dates].sort();
  const [from, to] = [sorted[0], sorted[sorted.length - 1]];
  const events = ctx.icu ? await ctx.icu.events(from, to).catch(() => []) : (await localPlan(ctx.userId, from, to)).events;
  const missing = missingRegularDates(p, dates, events.map((e) => e.start_date_local.slice(0, 10)));
  return missing.length
    ? ` Attention : l'athlète a déclaré une séance régulière (« ${p.equipment?.clubSessions} ») et la proposition n'a rien le ${missing.join(", ")}. Rappelle propose_plan avec la liste complète et cette séance (fixed: true), sauf si l'athlète t'a dit qu'elle n'a pas lieu.`
    : "";
}

export async function runTool(name: string, rawInput: unknown, ctx: ToolCtx): Promise<string> {
  if (name === "save_athlete_note") {
    const { note } = schemas.save_athlete_note.parse(rawInput);
    const [p] = await db.select({ n: schema.profiles.coachNotes }).from(schema.profiles).where(eq(schema.profiles.userId, ctx.userId));
    const notes = [p?.n, `- ${note}`].filter(Boolean).join("\n").slice(-4000);
    await db.update(schema.profiles).set({ coachNotes: notes, updatedAt: new Date() }).where(eq(schema.profiles.userId, ctx.userId));
    return "Note enregistrée.";
  }
  if (name === "schedule_zone_test") {
    const i = schemas.schedule_zone_test.parse(rawInput);
    await scheduleTest(ctx.userId, i.sport, i.date, i.protocol);
    return `Test de zones programmé le ${i.date}. L'athlète le voit en évidence dans l'app avec les conseils de préparation.`;
  }
  if (name === "cancel_zone_test") {
    const i = schemas.cancel_zone_test.parse(rawInput);
    await cancelTest(ctx.userId, i.sport);
    return "Test annulé.";
  }
  if (name === "record_zone_results") {
    const i = schemas.record_zone_results.parse(rawInput);
    const pace = i.threshold_pace ? parsePace(i.threshold_pace) : null;
    if (i.threshold_pace && !pace) return "Allure seuil illisible : utilise le format m:ss, par exemple 4:50.";
    if (!i.lthr && !pace && !i.ftp) return "Aucune valeur fournie : rien n'a été enregistré.";
    await recordResults(ctx.userId, i.sport, { testedOn: i.tested_on, source: i.source, lthr: i.lthr, maxHr: i.max_hr, thresholdPaceSec: pace ?? undefined, ftp: i.ftp });
    return "Seuils enregistrés. Le document « Mes zones » affiche maintenant les valeurs de l'athlète (onglet Zones de l'app).";
  }
  if (name === "propose_plan") {
    const i = schemas.propose_plan.parse(rawInput);
    let removals: { event_id: number; label: string }[] = [];
    if (i.remove_event_ids?.length) {
      if (!ctx.icu) return "intervals.icu n'est pas relié : tu ne peux pas retirer de séance du calendrier. Proposition non enregistrée.";
      const from = new Date(Date.now() - 7 * 86400_000).toISOString().slice(0, 10);
      const to = new Date(Date.now() + 180 * 86400_000).toISOString().slice(0, 10);
      const evs = await ctx.icu.events(from, to);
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
    const hint = await regularSessionHint(ctx, i.workouts.map((w) => w.date));
    return `Proposition enregistrée (${i.workouts.length} séance(s), ${removals.length} retrait(s)). Elle s'affiche dans l'app ; l'athlète peut la commenter ou la valider. Ne la recopie pas en entier dans ta réponse.${hint}`;
  }
  const icu = ctx.icu;
  if (!icu) return "intervals.icu n'est pas encore relié : pas d'historique disponible. Appuie-toi sur le profil déclaré.";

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
    default:
      return `Outil inconnu : ${name}`;
  }
}
