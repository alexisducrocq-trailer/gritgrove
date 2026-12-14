import { asc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";

export type ChatTurn = { role: "user" | "assistant"; content: string };

/**
 * Prépare l'historique envoyé au coach : il commence par un message de l'athlète,
 * les rôles alternent toujours (deux messages consécutifs du même rôle sont fusionnés)
 * et la nouvelle question arrive en dernier.
 */
export function toClaudeHistory(past: { role: string; content: string }[], userText: string): ChatTurn[] {
  const turns: ChatTurn[] = [];
  for (const m of past) {
    const role = m.role === "assistant" ? "assistant" : "user";
    if (turns.length === 0 && role === "assistant") continue;
    const prev = turns[turns.length - 1];
    if (prev && prev.role === role) prev.content = `${prev.content}\n\n${m.content}`;
    else turns.push({ role, content: m.content });
  }
  // La nouvelle question ne doit pas suivre un message de l'athlète resté sans réponse.
  const last = turns[turns.length - 1];
  if (last?.role === "user") last.content = `${last.content}\n\n${userText}`;
  else turns.push({ role: "user", content: userText });
  return turns;
}

/**
 * Enregistre une question et sa réponse. Une seule horloge, celle de la base : la question est
 * toujours datée juste avant sa réponse (mélanger l'heure du serveur et celle de la base inversait l'ordre).
 * clock_timestamp() donne l'heure exacte de l'écriture : avec now() et un écart fixe d'une milliseconde,
 * deux échanges rapprochés pouvaient se croiser.
 */
export async function saveExchange(userId: string, question: string, reply: string) {
  await db.insert(schema.messages).values([
    { userId, role: "user", content: question, createdAt: sql`clock_timestamp()` },
    { userId, role: "assistant", content: reply, createdAt: sql`clock_timestamp() + interval '1 microsecond'` },
  ]);
}

/** Conversation affichée dans l'app, de la plus ancienne à la plus récente. */
export async function getHistory(userId: string) {
  return db.select().from(schema.messages).where(eq(schema.messages.userId, userId)).orderBy(asc(schema.messages.createdAt));
}
