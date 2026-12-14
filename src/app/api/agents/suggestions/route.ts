import { and, desc, eq, gt, inArray, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { AGENT_SOURCES, agentAuthorized, type AgentSource } from "@/lib/agents";

export const dynamic = "force-dynamic";

const MAX_PER_DAY = 15;
const MAX_SCREENSHOT = 600_000; // caractères de data URL, environ 450 Ko

/** Dépose une suggestion d'agent comme ticket dans /admin/avis (statut « nouveau »). */
export async function POST(req: Request) {
  if (!agentAuthorized(req)) return new Response("Non autorisé", { status: 401 });
  const body = await req.json().catch(() => null) as { source?: string; page?: string; message?: string; screenshot?: string } | null;
  const source = body?.source as AgentSource;
  const message = String(body?.message ?? "").trim().slice(0, 4000);
  if (!AGENT_SOURCES.includes(source) || message.length < 10) {
    return Response.json({ error: "source (agent_testeur ou veille) et message (10 caractères min.) requis" }, { status: 400 });
  }
  const screenshot = typeof body?.screenshot === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(body.screenshot)
    && body.screenshot.length <= MAX_SCREENSHOT ? body.screenshot : null;

  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.betaFeedback)
    .where(and(inArray(schema.betaFeedback.source, [...AGENT_SOURCES]), gt(schema.betaFeedback.createdAt, new Date(Date.now() - 86400_000))));
  if ((r?.n ?? 0) >= MAX_PER_DAY) return Response.json({ error: "Limite quotidienne atteinte" }, { status: 429 });

  const [row] = await db.insert(schema.betaFeedback).values({
    userId: null, source, message, screenshot,
    page: body?.page ? String(body.page).slice(0, 200) : null,
  }).returning({ id: schema.betaFeedback.id });
  return Response.json({ ok: true, id: row.id, screenshot: Boolean(screenshot) });
}

/**
 * Suggestions des agents des 120 derniers jours (début du texte et statut), pour éviter les doublons.
 * Avec ?complet=1 : texte entier, pour qu'un fil de travail puisse les implémenter.
 */
export async function GET(req: Request) {
  if (!agentAuthorized(req)) return new Response("Non autorisé", { status: 401 });
  const complet = new URL(req.url).searchParams.get("complet") === "1";
  const rows = await db.select({
    id: schema.betaFeedback.id, date: schema.betaFeedback.createdAt, source: schema.betaFeedback.source, page: schema.betaFeedback.page,
    status: schema.betaFeedback.status, message: schema.betaFeedback.message, note: schema.betaFeedback.adminNote,
  }).from(schema.betaFeedback)
    .where(and(inArray(schema.betaFeedback.source, [...AGENT_SOURCES]), gt(schema.betaFeedback.createdAt, new Date(Date.now() - 120 * 86400_000))))
    .orderBy(desc(schema.betaFeedback.createdAt)).limit(200);
  return Response.json(complet ? rows : rows.map((r) => ({ ...r, message: r.message.slice(0, 300) })));
}

const STATUSES = ["nouveau", "en_cours", "fait", "ecarte"];

/** Change le statut (et la note interne) d'une suggestion d'agent. Les avis des vrais testeurs restent hors d'atteinte. */
export async function PATCH(req: Request) {
  if (!agentAuthorized(req)) return new Response("Non autorisé", { status: 401 });
  const body = await req.json().catch(() => null) as { id?: string; status?: string; note?: string } | null;
  const id = String(body?.id ?? "");
  const status = String(body?.status ?? "");
  if (!/^[0-9a-f-]{36}$/.test(id) || !STATUSES.includes(status)) {
    return Response.json({ error: "id et status (nouveau, en_cours, fait, ecarte) requis" }, { status: 400 });
  }
  const note = typeof body?.note === "string" ? body.note.trim().slice(0, 2000) || null : undefined;
  const [row] = await db.update(schema.betaFeedback)
    .set({ status, updatedAt: new Date(), ...(note !== undefined ? { adminNote: note } : {}) })
    .where(and(eq(schema.betaFeedback.id, id), inArray(schema.betaFeedback.source, [...AGENT_SOURCES])))
    .returning({ id: schema.betaFeedback.id });
  if (!row) return Response.json({ error: "Suggestion d'agent introuvable" }, { status: 404 });
  return Response.json({ ok: true });
}
