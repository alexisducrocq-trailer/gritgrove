import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { asc, desc, eq, sql } from "drizzle-orm";
import { ZodError } from "zod";
import { db, schema } from "@/db";
import { IntervalsAuthError, IntervalsClient } from "../intervals";
import { COACH_CHARTER } from "./prompt";
import { buildContext } from "./context";
import { TOOL_DEFS, runTool, type ToolCtx } from "./tools";
import { COACH_MODEL, chooseKey, recordUsage } from "./billing";
import { getDraft } from "./proposals";
import { touchActivity } from "../activity";

const MAX_ITERATIONS = 10;
const HISTORY_MESSAGES = 30;

export type CoachResult =
  | { ok: true; reply: string; proposalChanged: boolean }
  | { ok: false; error: "quota" | "no_app_key" | "daily_limit" | "busy" | "bad_key" | "intervals_expired" | "unavailable"; message: string };

export async function askCoach(userId: string, userText: string): Promise<CoachResult> {
  await touchActivity(userId);
  const key = await chooseKey(userId);
  if ("error" in key) {
    return {
      ok: false, error: key.error,
      message: {
        quota: "Le quota offert pendant la bêta est épuisé. Ajoute ta propre clé Anthropic dans les réglages pour continuer.",
        daily_limit: "Tu as beaucoup échangé avec le coach ces dernières 24 heures. Il reprend demain, ou dès maintenant si tu ajoutes ta propre clé Anthropic dans les réglages.",
        busy: "Le coach est très sollicité aujourd'hui pendant la bêta. Réessaie demain, merci de ta patience.",
        no_app_key: "Le coach n'est pas encore configuré sur ce serveur.",
      }[key.error],
    };
  }

  const [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.userId, userId));
  const icu = await IntervalsClient.forUser(userId);

  let context: string;
  try {
    context = await buildContext(profile, icu);
    const draft = await getDraft(userId);
    context += draft
      ? `\n\nPROPOSITION EN ATTENTE DE VALIDATION (l'athlète la voit dans l'app)\n${draft.summary}\n${draft.workouts.map((w) => `${w.date} | ${w.sport} | "${w.name}" | ${w.duration_minutes}min${w.external_id ? ` | remplace ${w.external_id}` : ""}\n${w.description}`).join("\n\n")}${draft.removals.length ? `\nRetraits : ${draft.removals.map((r) => r.label).join(", ")}` : ""}`
      : "\n\nAucune proposition en attente.";
  } catch (e) {
    if (e instanceof IntervalsAuthError) {
      return { ok: false, error: "intervals_expired", message: "La connexion à intervals.icu a expiré. Reconnecte-la pour que le coach puisse lire tes données." };
    }
    throw e;
  }

  const past = await db.select().from(schema.messages)
    .where(eq(schema.messages.userId, userId))
    .orderBy(desc(schema.messages.createdAt)).limit(HISTORY_MESSAGES);
  past.reverse();

  const messages: Anthropic.Beta.BetaMessageParam[] = [];
  for (const m of past) {
    const role = m.role === "assistant" ? "assistant" : "user";
    // L'historique doit commencer par un message utilisateur
    if (messages.length === 0 && role === "assistant") continue;
    // Deux messages consécutifs du même rôle sont fusionnés : l'alternance reste correcte même si l'historique est imparfait.
    const prev = messages[messages.length - 1];
    if (prev && prev.role === role && typeof prev.content === "string") prev.content = `${prev.content}\n\n${m.content}`;
    else messages.push({ role, content: m.content });
  }
  // La nouvelle question ne doit pas suivre un message utilisateur resté sans réponse.
  const last = messages[messages.length - 1];
  if (last?.role === "user" && typeof last.content === "string") messages.pop();
  messages.push(last?.role === "user" && typeof last.content === "string"
    ? { role: "user", content: `${last.content}\n\n${userText}` }
    : { role: "user", content: userText });

  const client = new Anthropic({ apiKey: key.apiKey, maxRetries: 2, timeout: 120_000 });
  const ctx: ToolCtx = { userId, icu, proposalChanged: false };
  let reply = "";

  try {
    for (let i = 0; i < MAX_ITERATIONS; i++) {
      const response = await client.beta.messages.create({
        model: COACH_MODEL,
        max_tokens: 16000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort: "medium" },
        system: [
          { type: "text", text: COACH_CHARTER, cache_control: { type: "ephemeral" } },
          { type: "text", text: `CONTEXTE DE L'ATHLÈTE\n${context}` },
        ],
        tools: TOOL_DEFS,
        cache_control: { type: "ephemeral" },
        messages,
      });
      await recordUsage(userId, response.model, response.usage, key.paidBy);

      if (response.stop_reason === "refusal") {
        reply = "Je ne peux pas répondre à cette demande. Reformule-la ou pose-moi une autre question sur ton entraînement.";
        break;
      }

      messages.push({ role: "assistant", content: response.content });
      const text = response.content
        .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
        .map((b) => b.text).join("\n").trim();
      if (text) reply = text;

      if (response.stop_reason === "pause_turn") continue;
      if (response.stop_reason !== "tool_use") break;

      const toolUses = response.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
      const results: Anthropic.Beta.BetaToolResultBlockParam[] = await Promise.all(toolUses.map(async (t) => {
        try {
          return { type: "tool_result" as const, tool_use_id: t.id, content: await runTool(t.name, t.input, ctx) };
        } catch (e) {
          const msg = e instanceof ZodError ? `Entrée invalide : ${e.message}` : e instanceof Error ? e.message : String(e);
          return { type: "tool_result" as const, tool_use_id: t.id, content: msg, is_error: true };
        }
      }));
      messages.push({ role: "user", content: results });
    }
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) {
      return { ok: false, error: "bad_key", message: key.paidBy === "user" ? "Ta clé Anthropic est refusée. Vérifie-la dans les réglages." : "Le coach est momentanément indisponible." };
    }
    if (e instanceof Anthropic.RateLimitError || e instanceof Anthropic.APIError) {
      console.error("Claude API", e);
      return { ok: false, error: "unavailable", message: "Le coach est momentanément indisponible, réessaie dans une minute." };
    }
    throw e;
  }

  if (!reply) reply = "C'est fait.";
  // Une seule horloge, celle de la base : la question est toujours datée juste avant sa réponse.
  // (Mélanger l'heure du serveur et celle de la base inversait l'ordre quand les deux horloges différaient.)
  await db.insert(schema.messages).values([
    { userId, role: "user", content: userText, createdAt: sql`now()` },
    { userId, role: "assistant", content: reply, createdAt: sql`now() + interval '1 millisecond'` },
  ]);
  return { ok: true, reply, proposalChanged: ctx.proposalChanged };
}

export async function getHistory(userId: string) {
  return db.select().from(schema.messages).where(eq(schema.messages.userId, userId)).orderBy(asc(schema.messages.createdAt));
}
