import "server-only";
import { and, eq, gt, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { decrypt } from "../crypto";
import { DEMO_MESSAGE_LIMIT, isDemoEmail } from "../agents";

// Prix en dollars par million de tokens (tarifs publics Anthropic, déc. 2026).
const PRICES: Record<string, { in: number; out: number; cacheRead: number; cacheWrite: number }> = {
  "claude-opus-5-5": { in: 4, out: 20, cacheRead: 0.2, cacheWrite: 5 },
  "claude-sonnet-5-5": { in: 2, out: 10, cacheRead: 0.1, cacheWrite: 2.5 },
  "claude-haiku-5-5": { in: 0.1, out: 0.5, cacheRead: 0.01, cacheWrite: 0.125 },
  "claude-opus-4-8": { in: 5, out: 25, cacheRead: 0.5, cacheWrite: 6.25 },
  "claude-sonnet-5": { in: 2, out: 10, cacheRead: 0.2, cacheWrite: 2.5 },
};
const FALLBACK_PRICE = { in: 5, out: 25, cacheRead: 0.5, cacheWrite: 6.25 };

export const COACH_MODEL = process.env.COACH_MODEL ?? "claude-opus-5-5";
export const FREE_QUOTA_USD = Number(process.env.FREE_QUOTA_USD ?? "5");
/** Messages par compte sur 24 h glissantes quand c'est l'app qui paie. */
export const DAILY_MESSAGE_LIMIT = Number(process.env.DAILY_MESSAGE_LIMIT ?? "30");
/** Dépense totale de l'app sur 24 h glissantes, tous comptes confondus : coupe-circuit si quelqu'un multiplie les comptes. */
export const APP_DAILY_BUDGET_USD = Number(process.env.APP_DAILY_BUDGET_USD ?? "5");

export type Usage = { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number | null; cache_creation_input_tokens?: number | null };

export function costMicroUsd(model: string, u: Usage): number {
  const p = PRICES[model] ?? FALLBACK_PRICE;
  const dollars =
    (u.input_tokens * p.in + u.output_tokens * p.out +
      (u.cache_read_input_tokens ?? 0) * p.cacheRead + (u.cache_creation_input_tokens ?? 0) * p.cacheWrite) / 1_000_000;
  return Math.round(dollars * 1_000_000);
}

export async function recordUsage(userId: string, model: string, u: Usage, paidBy: "app" | "user") {
  await db.insert(schema.aiUsage).values({
    userId, model,
    inputTokens: u.input_tokens, outputTokens: u.output_tokens,
    cacheReadTokens: u.cache_read_input_tokens ?? 0, cacheWriteTokens: u.cache_creation_input_tokens ?? 0,
    costMicroUsd: costMicroUsd(model, u), paidBy,
  });
}

export async function appSpendUsd(userId: string): Promise<number> {
  const [r] = await db.select({ s: sql<number>`coalesce(sum(${schema.aiUsage.costMicroUsd}),0)::bigint` })
    .from(schema.aiUsage)
    .where(and(eq(schema.aiUsage.userId, userId), eq(schema.aiUsage.paidBy, "app")));
  return Number(r?.s ?? 0) / 1_000_000;
}

export type KeyChoice = { apiKey: string; paidBy: "app" | "user" } | { error: "quota" | "no_app_key" | "daily_limit" | "busy" };

const dayAgo = () => new Date(Date.now() - 86400_000);

async function messagesLast24h(userId: string): Promise<number> {
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.messages)
    .where(and(eq(schema.messages.userId, userId), eq(schema.messages.role, "user"), gt(schema.messages.createdAt, dayAgo())));
  return Number(r?.n ?? 0);
}

async function appSpendLast24hUsd(): Promise<number> {
  const [r] = await db.select({ s: sql<number>`coalesce(sum(${schema.aiUsage.costMicroUsd}),0)::bigint` })
    .from(schema.aiUsage)
    .where(and(eq(schema.aiUsage.paidBy, "app"), gt(schema.aiUsage.createdAt, dayAgo())));
  return Number(r?.s ?? 0) / 1_000_000;
}

/** Clé perso si l'utilisateur en a mis une, sinon la clé de l'app tant que le quota offert n'est pas épuisé. */
export async function chooseKey(userId: string): Promise<KeyChoice> {
  const [k] = await db.select().from(schema.userApiKeys).where(eq(schema.userApiKeys.userId, userId));
  if (k) return { apiKey: decrypt(k.anthropicKeyEnc), paidBy: "user" };
  const appKey = process.env.ANTHROPIC_API_KEY;
  if (!appKey) return { error: "no_app_key" };
  if ((await appSpendUsd(userId)) >= FREE_QUOTA_USD) return { error: "quota" };
  const [u] = await db.select({ email: schema.users.email }).from(schema.users).where(eq(schema.users.id, userId));
  const limit = u && isDemoEmail(u.email) ? DEMO_MESSAGE_LIMIT : DAILY_MESSAGE_LIMIT;
  if ((await messagesLast24h(userId)) >= limit) return { error: "daily_limit" };
  if ((await appSpendLast24hUsd()) >= APP_DAILY_BUDGET_USD) return { error: "busy" };
  return { apiKey: appKey, paidBy: "app" };
}
