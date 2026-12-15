"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import Anthropic from "@anthropic-ai/sdk";
import { db, schema } from "@/db";
import { requireUser, logout, openSession, setPassword } from "@/lib/auth";
import { encrypt } from "@/lib/crypto";
import { passwordProblem, verifyPassword } from "@/lib/password";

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

export async function changeMyPassword(_p: PasswordState, form: FormData): Promise<PasswordState> {
  const user = await requireUser();
  const password = String(form.get("password") ?? "");
  if (user.passwordHash) {
    const current = String(form.get("current") ?? "").slice(0, 200);
    if (!current || !(await verifyPassword(current, user.passwordHash))) return { error: "Ton mot de passe actuel n'est pas le bon." };
  }
  const problem = passwordProblem(password);
  if (problem) return { error: problem };
  await setPassword(user.id, password); // ferme toutes les sessions
  await openSession(user.id); // puis rouvre celle de cet appareil
  revalidatePath("/app/reglages");
  return { ok: true };
}
