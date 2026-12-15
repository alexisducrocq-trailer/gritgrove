import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getAuth } from "@/lib/auth";
import { randomToken } from "@/lib/crypto";
import { hashPassword } from "@/lib/password";
import { agentAuthorized, DEMO_EMAIL } from "@/lib/agents";

export const dynamic = "force-dynamic";

/** Repart d'un compte de démo vierge et ouvre une session dessus (cookie posé dans la réponse). */
export async function POST(req: Request) {
  if (!agentAuthorized(req)) return new Response("Non autorisé", { status: 401 });
  await db.delete(schema.users).where(eq(schema.users.email, DEMO_EMAIL));
  const [user] = await db.insert(schema.users).values({ email: DEMO_EMAIL, emailVerified: true, remindersEnabled: false }).returning();
  // Mot de passe jetable, connu de cette seule requête : il sert à ouvrir la session de démo par le chemin normal.
  const password = randomToken();
  await db.insert(schema.authAccounts).values({ userId: user.id, providerId: "credential", accountId: user.id, password: await hashPassword(password) });
  const signIn = await getAuth().api.signInEmail({ body: { email: DEMO_EMAIL, password }, asResponse: true });
  const res = Response.json({ ok: true, next: "/onboarding" });
  for (const cookie of signIn.headers.getSetCookie()) res.headers.append("set-cookie", cookie);
  return res;
}

/** Supprime le compte de démo et tout ce qu'il a créé, pour ne pas fausser les statistiques. */
export async function DELETE(req: Request) {
  if (!agentAuthorized(req)) return new Response("Non autorisé", { status: 401 });
  await db.delete(schema.users).where(eq(schema.users.email, DEMO_EMAIL));
  return Response.json({ ok: true });
}
