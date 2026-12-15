"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { jwtVerify } from "jose";
import { db, schema } from "@/db";
import { getAuth } from "@/lib/auth";
import { verifyPassword } from "@/lib/password";

export type ConfirmState = { error?: string };

/**
 * Confirmation d'inscription. On redemande le mot de passe choisi : si quelqu'un a lancé une inscription
 * avec ton adresse et son propre mot de passe, cliquer sur le lien reçu ne lui ouvre pas ton compte.
 */
export async function confirmSignup(_prev: ConfirmState, form: FormData): Promise<ConfirmState> {
  const token = String(form.get("token") ?? "");
  const password = String(form.get("password") ?? "").slice(0, 200);
  const auth = getAuth();
  const ctx = await auth.$context;

  let userId: string | undefined;
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(ctx.secret), { algorithms: ["HS256"] });
    userId = typeof payload.userId === "string" ? payload.userId : undefined;
  } catch {
    userId = undefined;
  }
  if (!userId) redirect("/auth/confirmer?erreur=1");

  const [user] = await db.select({ verified: schema.users.emailVerified }).from(schema.users).where(eq(schema.users.id, userId));
  if (!user) redirect("/auth/confirmer?erreur=1");
  if (user.verified) redirect("/connexion");

  const [account] = await db
    .select({ hash: schema.authAccounts.password })
    .from(schema.authAccounts)
    .where(and(eq(schema.authAccounts.userId, userId), eq(schema.authAccounts.providerId, "credential")));
  if (!account?.hash || !(await verifyPassword(password, account.hash))) {
    return { error: "Ce n'est pas le mot de passe choisi à l'inscription. Si tu n'as pas créé ce compte, ignore simplement l'email." };
  }

  try {
    await auth.api.verifyEmail({ query: { token }, headers: await headers() });
  } catch {
    redirect("/auth/confirmer?erreur=1");
  }
  redirect("/auth/suite");
}
