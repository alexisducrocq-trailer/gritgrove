import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { randomToken } from "@/lib/crypto";
import { oauthAuthorizeUrl } from "@/lib/intervals";
import { APP_URL, IS_PROD } from "@/lib/env";

export async function GET() {
  if (!(await getCurrentUser())) return NextResponse.redirect(`${APP_URL}/connexion`);
  const state = randomToken(16);
  (await cookies()).set("gg_oauth_state", state, { httpOnly: true, secure: IS_PROD, sameSite: "lax", path: "/", maxAge: 600 });
  return NextResponse.redirect(oauthAuthorizeUrl(state));
}
