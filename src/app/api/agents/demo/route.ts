import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { openSession } from "@/lib/auth";
import { agentAuthorized, DEMO_EMAIL } from "@/lib/agents";

export const dynamic = "force-dynamic";

/** Repart d'un compte de démo vierge et ouvre une session dessus (cookie posé dans la réponse). */
export async function POST(req: Request) {
  if (!agentAuthorized(req)) return new Response("Non autorisé", { status: 401 });
  await db.delete(schema.users).where(eq(schema.users.email, DEMO_EMAIL));
  const [user] = await db.insert(schema.users).values({ email: DEMO_EMAIL, remindersEnabled: false }).returning();
  await openSession(user.id);
  return Response.json({ ok: true, next: "/onboarding" });
}

/** Supprime le compte de démo et tout ce qu'il a créé, pour ne pas fausser les statistiques. */
export async function DELETE(req: Request) {
  if (!agentAuthorized(req)) return new Response("Non autorisé", { status: 401 });
  await db.delete(schema.users).where(eq(schema.users.email, DEMO_EMAIL));
  return Response.json({ ok: true });
}
