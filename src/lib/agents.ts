import "server-only";
import { timingSafeEqual } from "node:crypto";

/**
 * Agents d'amélioration continue (testeur et veille), pilotés par des tâches planifiées Claude.
 * Ils n'utilisent qu'un compte de démo fictif, recréé à chaque passage et supprimé à la fin :
 * ils ne voient jamais les données des vrais testeurs. Ils ne font que proposer des tickets dans /admin/avis.
 */
export const DEMO_EMAIL = "agent-testeur@demo.gritgrove.invalid";
/** Messages au coach par passage pour le compte de démo (clé de l'app). */
export const DEMO_MESSAGE_LIMIT = Number(process.env.DEMO_MESSAGE_LIMIT ?? "8");
export const AGENT_SOURCES = ["agent_testeur", "veille"] as const;
export type AgentSource = (typeof AGENT_SOURCES)[number];

export const isDemoEmail = (email: string) => email.toLowerCase() === DEMO_EMAIL;

/** Vérifie l'en-tête x-agents-token contre AGENTS_TOKEN (comparaison à temps constant). */
export function agentAuthorized(req: Request) {
  const secret = process.env.AGENTS_TOKEN;
  const given = req.headers.get("x-agents-token") ?? "";
  if (!secret || secret.length < 24 || given.length !== secret.length) return false;
  return timingSafeEqual(Buffer.from(given), Buffer.from(secret));
}
