import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { exchangeOAuthCode, saveConnection } from "@/lib/intervals";
import { APP_URL } from "@/lib/env";
import { sendLocalPlanToIntervals } from "@/lib/local-plan";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.redirect(`${APP_URL}/connexion`);
  const jar = await cookies();
  const expected = jar.get("gg_oauth_state")?.value;
  jar.delete("gg_oauth_state");
  const popup = jar.get("gg_oauth_popup")?.value === "1";
  jar.delete("gg_oauth_popup");
  const fail = (code: string) => NextResponse.redirect(popup ? `${APP_URL}/connecter/termine?erreur=${code}` : `${APP_URL}/connecter?erreur=${code}`);
  const { searchParams } = req.nextUrl;
  const code = searchParams.get("code");
  if (searchParams.get("error") || !code || !expected || searchParams.get("state") !== expected) {
    return fail("refus");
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
    return fail("echange");
  }
  // Séances déjà validées dans GritGrove : elles partent sur la montre. En cas d'échec, la connexion reste faite.
  await sendLocalPlanToIntervals(user.id).catch((e) => console.error("Envoi du plan local vers intervals.icu", e));
  return NextResponse.redirect(popup ? `${APP_URL}/connecter/termine?ok=1` : `${APP_URL}/app?bienvenue=1`);
}
