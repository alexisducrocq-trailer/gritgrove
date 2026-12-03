import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { exchangeOAuthCode, saveConnection } from "@/lib/intervals";
import { APP_URL } from "@/lib/env";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.redirect(`${APP_URL}/connexion`);
  const jar = await cookies();
  const expected = jar.get("gg_oauth_state")?.value;
  jar.delete("gg_oauth_state");
  const { searchParams } = req.nextUrl;
  const code = searchParams.get("code");
  if (searchParams.get("error") || !code || !expected || searchParams.get("state") !== expected) {
    return NextResponse.redirect(`${APP_URL}/connecter?erreur=refus`);
  }
  try {
    const tok = await exchangeOAuthCode(code);
    await saveConnection(user.id, {
      method: "oauth",
      athleteId: tok.athlete?.id ?? "0",
      athleteName: tok.athlete?.name,
      secret: tok.access_token,
      scope: tok.scope,
    });
  } catch (e) {
    console.error("OAuth intervals.icu", e);
    return NextResponse.redirect(`${APP_URL}/connecter?erreur=echange`);
  }
  return NextResponse.redirect(`${APP_URL}/app?bienvenue=1`);
}
