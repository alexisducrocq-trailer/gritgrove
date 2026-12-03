"use server";
import { z } from "zod";
import { requestLoginLink } from "@/lib/auth";

export type LoginState = { status: "idle" | "sent" | "error"; message?: string };

export async function sendLink(_prev: LoginState, form: FormData): Promise<LoginState> {
  const parsed = z.string().trim().email().max(200).safeParse(form.get("email"));
  if (!parsed.success) return { status: "error", message: "Cette adresse email ne semble pas valide." };
  try {
    await requestLoginLink(parsed.data);
  } catch (e) {
    console.error(e);
    return { status: "error", message: "L'envoi a échoué. Réessayez dans un instant." };
  }
  return { status: "sent" };
}
