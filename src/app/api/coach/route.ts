import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { askCoach } from "@/lib/coach/engine";

export const maxDuration = 300;

const Body = z.object({ message: z.string().trim().min(1).max(4000) });

// Un seul échange à la fois par utilisateur (évite les doubles clics coûteux).
const inFlight = new Set<string>();

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false, message: "Session expirée, reconnectez-vous." }, { status: 401 });
  if (!user.consentHealthAt) return NextResponse.json({ ok: false, message: "Terminez d'abord votre profil." }, { status: 403 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, message: "Message vide." }, { status: 400 });
  if (inFlight.has(user.id)) return NextResponse.json({ ok: false, message: "Le coach répond déjà à votre message précédent." }, { status: 429 });
  inFlight.add(user.id);
  try {
    const result = await askCoach(user.id, parsed.data.message);
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch (e) {
    console.error("coach", e);
    return NextResponse.json({ ok: false, message: "Une erreur est survenue. Réessayez." }, { status: 500 });
  } finally {
    inFlight.delete(user.id);
  }
}
