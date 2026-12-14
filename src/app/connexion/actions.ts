"use server";
import { z } from "zod";
import { cookies } from "next/headers";
import { requestLoginLink } from "@/lib/auth";
import { IS_PROD } from "@/lib/env";

export type LoginState = { status: "idle" | "sent" | "error"; message?: string };

export async function sendLink(_prev: LoginState, form: FormData): Promise<LoginState> {
  const parsed = z.string().trim().email().max(200).safeParse(form.get("email"));
  if (!parsed.success) return { status: "error", message: "Cette adresse email ne semble pas valide." };
  const parcours = form.get("parcours");
  if (parcours === "paris" || parcours === "general") {
    (await cookies()).set("gg_parcours", parcours, { httpOnly: true, secure: IS_PROD, sameSite: "lax", path: "/", maxAge: 90 * 86400 });
  }
  try {
    await requestLoginLink(parsed.data);
  } catch (e) {
    console.error(e);
    return { status: "error", message: "L'envoi a échoué. Réessaie dans un instant." };
  }
  return { status: "sent" };
}
