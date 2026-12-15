"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { isAPIError } from "better-auth/api";
import { db, schema } from "@/db";
import { getAuth } from "@/lib/auth";
import { passwordProblem } from "@/lib/password";

export type ResetState = { error?: string };

/** Mot de passe oublié : enregistre le nouveau mot de passe, ferme les autres sessions et connecte cet appareil. */
export async function chooseNewPassword(_prev: ResetState, form: FormData): Promise<ResetState> {
  const token = String(form.get("token") ?? "");
  const password = String(form.get("password") ?? "");
  const problem = passwordProblem(password);
  if (problem) return { error: problem };
  if (!token) redirect("/auth/mot-de-passe?erreur=1");

  // Le jeton désigne le compte : on retrouve son adresse pour ouvrir la session juste après.
  const auth = getAuth();
  const link = await (await auth.$context).internalAdapter.findVerificationValue(`reset-password:${token}`);
  const valid = link && link.expiresAt > new Date();
  const [user] = valid ? await db.select({ email: schema.users.email }).from(schema.users).where(eq(schema.users.id, link.value)) : [];
  if (!user) redirect("/auth/mot-de-passe?erreur=1");

  try {
    await auth.api.resetPassword({ body: { token, newPassword: password } });
  } catch (e) {
    if (isAPIError(e) && e.body?.code === "MOT_DE_PASSE_REFUSE") return { error: e.body.message };
    redirect("/auth/mot-de-passe?erreur=1");
  }
  await auth.api.signInEmail({ body: { email: user.email, password }, headers: await headers() });
  redirect("/auth/suite");
}
