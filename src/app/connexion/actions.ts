"use server";
import { z } from "zod";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { homeAfterLogin, requestLoginLink, requestPasswordReset, requestSignup, signInWithPassword } from "@/lib/auth";
import { passwordProblem } from "@/lib/password";
import { IS_PROD } from "@/lib/env";

// email : renvoyé en cas d'erreur pour que le champ reste rempli (React vide le formulaire après chaque envoi).
export type LoginState = { status: "idle" | "sent" | "error"; message?: string; email?: string };

const emailSchema = z.string().trim().email().max(200);
const BAD_EMAIL = "Cette adresse email ne semble pas valide.";

async function rememberParcours(form: FormData) {
  const parcours = form.get("parcours");
  if (parcours === "paris" || parcours === "general") {
    (await cookies()).set("gg_parcours", parcours, { httpOnly: true, secure: IS_PROD, sameSite: "lax", path: "/", maxAge: 90 * 86400 });
  }
}

/** Connexion sans mot de passe : lien envoyé par email. */
export async function sendLink(_prev: LoginState, form: FormData): Promise<LoginState> {
  const parsed = emailSchema.safeParse(form.get("email"));
  if (!parsed.success) return { status: "error", message: BAD_EMAIL };
  await rememberParcours(form);
  try {
    await requestLoginLink(parsed.data);
  } catch (e) {
    console.error(e);
    return { status: "error", message: "L'envoi a échoué. Réessaie dans un instant." };
  }
  return { status: "sent" };
}

/** Connexion avec email et mot de passe. */
export async function signIn(_prev: LoginState, form: FormData): Promise<LoginState> {
  const typed = String(form.get("email") ?? "").slice(0, 200);
  const email = emailSchema.safeParse(typed);
  const password = String(form.get("password") ?? "");
  if (!email.success) return { status: "error", message: BAD_EMAIL, email: typed };
  if (!password) return { status: "error", message: "Tape ton mot de passe.", email: typed };
  await rememberParcours(form);
  const result = await signInWithPassword(email.data, password.slice(0, 200));
  if (!result.ok) {
    return {
      status: "error",
      email: typed,
      message: result.reason === "bloque"
        ? "Trop d'essais avec ce compte. Attends 15 minutes, ou choisis un nouveau mot de passe avec « Mot de passe oublié »."
        : "Email ou mot de passe incorrect. Si tu te connectais jusqu'ici par lien email, choisis d'abord un mot de passe avec « Mot de passe oublié ».",
    };
  }
  redirect(await homeAfterLogin(result.userId));
}

/** Création de compte : email et mot de passe, puis confirmation de l'adresse par email. */
export async function signUp(_prev: LoginState, form: FormData): Promise<LoginState> {
  const typed = String(form.get("email") ?? "").slice(0, 200);
  const email = emailSchema.safeParse(typed);
  const password = String(form.get("password") ?? "");
  if (!email.success) return { status: "error", message: BAD_EMAIL, email: typed };
  const problem = passwordProblem(password);
  if (problem) return { status: "error", message: problem, email: typed };
  await rememberParcours(form);
  try {
    await requestSignup(email.data, password);
  } catch (e) {
    console.error(e);
    return { status: "error", message: "L'envoi a échoué. Réessaie dans un instant.", email: typed };
  }
  return { status: "sent" };
}

/** Mot de passe oublié : lien de réinitialisation par email. */
export async function forgotPassword(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = emailSchema.safeParse(form.get("email"));
  if (!email.success) return { status: "error", message: BAD_EMAIL };
  try {
    await requestPasswordReset(email.data);
  } catch (e) {
    console.error(e);
    return { status: "error", message: "L'envoi a échoué. Réessaie dans un instant." };
  }
  return { status: "sent" };
}
