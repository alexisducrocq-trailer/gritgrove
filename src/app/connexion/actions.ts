"use server";
import { cookies } from "next/headers";
import { IS_PROD } from "@/lib/env";

/** Retient le parcours choisi sur l'accueil (Paris ou général) pour l'onboarding. */
export async function rememberParcours(parcours: string): Promise<void> {
  if (parcours === "paris" || parcours === "general") {
    (await cookies()).set("gg_parcours", parcours, { httpOnly: true, secure: IS_PROD, sameSite: "lax", path: "/", maxAge: 90 * 86400 });
  }
}
