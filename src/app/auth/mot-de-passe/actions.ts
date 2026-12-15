"use server";
import { redirect } from "next/navigation";
import { homeAfterLogin, resetPassword } from "@/lib/auth";
import { passwordProblem } from "@/lib/password";

export type ResetState = { error?: string };

export async function chooseNewPassword(_prev: ResetState, form: FormData): Promise<ResetState> {
  const token = String(form.get("token") ?? "");
  const password = String(form.get("password") ?? "");
  const problem = passwordProblem(password);
  if (problem) return { error: problem };
  const userId = token ? await resetPassword(token, password) : null;
  if (!userId) redirect("/auth/mot-de-passe?erreur=1");
  redirect(await homeAfterLogin(userId));
}
