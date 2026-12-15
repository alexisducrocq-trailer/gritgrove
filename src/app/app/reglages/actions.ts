"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { isAPIError } from "better-auth/api";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import Anthropic from "@anthropic-ai/sdk";
import { db, schema } from "@/db";
import { afterPasswordChange, getAuth, hasPassword, logout, requireUser } from "@/lib/auth";
import { encrypt } from "@/lib/crypto";
import { passwordProblem } from "@/lib/password";

export type KeyState = { error?: string; ok?: boolean };

export async function saveAnthropicKey(_p: KeyState, form: FormData): Promise<KeyState> {
  const user = await requireUser();
  const key = String(form.get("key") ?? "").trim();
  if (!key.startsWith("sk-ant-")) return { error: "Une clé Anthropic commence par sk-ant-." };
  try {
    await new Anthropic({ apiKey: key, maxRetries: 0, timeout: 20_000 }).models.list({ limit: 1 });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return { error: "Anthropic refuse cette clé." };
    return { error: "Impossible de vérifier la clé pour le moment, réessaie." };
  }
  const values = { userId: user.id, anthropicKeyEnc: encrypt(key), createdAt: new Date() };
  await db.insert(schema.userApiKeys).values(values).onConflictDoUpdate({ target: schema.userApiKeys.userId, set: values });
  revalidatePath("/app/reglages");
  return { ok: true };
}

export async function removeAnthropicKey() {
  const user = await requireUser();
  await db.delete(schema.userApiKeys).where(eq(schema.userApiKeys.userId, user.id));
  revalidatePath("/app/reglages");
}

export async function disconnectIntervals() {
  const user = await requireUser();
  await db.delete(schema.intervalsConnections).where(eq(schema.intervalsConnections.userId, user.id));
  revalidatePath("/app");
  redirect("/app/reglages");
}

export async function withdrawConsent() {
  const user = await requireUser();
  await db.delete(schema.intervalsConnections).where(eq(schema.intervalsConnections.userId, user.id));
  await db.update(schema.users).set({ consentHealthAt: null, consentVersion: null }).where(eq(schema.users.id, user.id));
  await db.update(schema.profiles).set({ onboardedAt: null }).where(eq(schema.profiles.userId, user.id));
  redirect("/app/reglages?retire=1");
}

export async function clearConversation() {
  const user = await requireUser();
  await db.delete(schema.messages).where(eq(schema.messages.userId, user.id));
  redirect("/app");
}

export async function deleteAccount(form: FormData) {
  const user = await requireUser();
  if (String(form.get("confirm") ?? "").trim().toUpperCase() !== "SUPPRIMER") redirect("/app/reglages?suppression=1");
  await logout();
  await db.delete(schema.users).where(eq(schema.users.id, user.id)); // cascade sur toutes les tables
  redirect("/?compte-supprime=1");
}

export async function signOut() {
  await logout();
  redirect("/");
}

export async function setReminders(form: FormData) {
  const user = await requireUser();
  await db.update(schema.users).set({ remindersEnabled: form.get("enabled") === "1" }).where(eq(schema.users.id, user.id));
  revalidatePath("/app/reglages");
}

export type PasswordState = { error?: string; ok?: boolean };

/** Premier mot de passe d'un compte qui se connectait par lien email (le changement, lui, passe par password-form.tsx). */
export async function setFirstPassword(_p: PasswordState, form: FormData): Promise<PasswordState> {
  const user = await requireUser();
  const password = String(form.get("password") ?? "");
  const problem = passwordProblem(password);
  if (problem) return { error: problem };
  if (await hasPassword(user.id)) return { error: "Tu as déjà un mot de passe. Recharge la page pour le changer." };
  const auth = getAuth();
  const h = await headers();
  try {
    await auth.api.setPassword({ body: { newPassword: password }, headers: h });
    await auth.api.revokeOtherSessions({ headers: h });
  } catch (e) {
    if (isAPIError(e) && e.body?.code === "MOT_DE_PASSE_REFUSE") return { error: e.body.message };
    console.error("Premier mot de passe", e);
    return { error: "L'enregistrement a échoué. Recharge la page et réessaie." };
  }
  await afterPasswordChange(user);
  return { ok: true };
}
