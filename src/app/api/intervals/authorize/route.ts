import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { randomToken } from "@/lib/crypto";
import { oauthAuthorizeUrl } from "@/lib/intervals";
import { APP_URL, IS_PROD } from "@/lib/env";

export async function GET(req: Request) {
  if (!(await getCurrentUser())) return NextResponse.redirect(`${APP_URL}/connexion`);
  const state = randomToken(16);
  const jar = await cookies();
  jar.set("gg_oauth_state", state, { httpOnly: true, secure: IS_PROD, sameSite: "lax", path: "/", maxAge: 600 });
  // Ouvert dans une fenêtre par-dessus l'app : le retour fermera la fenêtre au lieu de recharger la page.
  if (new URL(req.url).searchParams.get("fenetre") === "1") jar.set("gg_oauth_popup", "1", { httpOnly: true, secure: IS_PROD, sameSite: "lax", path: "/", maxAge: 600 });
  else jar.delete("gg_oauth_popup");
  return NextResponse.redirect(oauthAuthorizeUrl(state));
}
