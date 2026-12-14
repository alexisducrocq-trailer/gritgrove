import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { askCoach } from "@/lib/coach/engine";

export const maxDuration = 300;

const MAX_MESSAGE_LENGTH = 1500;
const Body = z.object({ message: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH) });

// Un seul échange à la fois par utilisateur (évite les doubles clics coûteux).
const inFlight = new Set<string>();

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false, message: "Session expirée, reconnecte-toi." }, { status: 401 });
  if (!user.consentHealthAt) return NextResponse.json({ ok: false, message: "Termine d'abord ton profil." }, { status: 403 });
  if (user.blockedAt) return NextResponse.json({ ok: false, message: "Ton accès au coach est suspendu. Écris à Alexis via le bouton « Avis » si tu penses que c'est une erreur." }, { status: 403 });
  const raw = await req.json().catch(() => null);
  const parsed = Body.safeParse(raw);
  if (!parsed.success) {
    const tooLong = typeof raw?.message === "string" && raw.message.trim().length > MAX_MESSAGE_LENGTH;
    return NextResponse.json({ ok: false, message: tooLong ? `Ton message est trop long (${MAX_MESSAGE_LENGTH} caractères au maximum). Raccourcis-le ou coupe-le en deux.` : "Message vide." }, { status: 400 });
  }
  if (inFlight.has(user.id)) return NextResponse.json({ ok: false, message: "Le coach répond déjà à ton message précédent." }, { status: 429 });
  inFlight.add(user.id);
  try {
    const result = await askCoach(user.id, parsed.data.message);
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch (e) {
    console.error("coach", e);
    return NextResponse.json({ ok: false, message: "Une erreur est survenue. Réessaie." }, { status: 500 });
  } finally {
    inFlight.delete(user.id);
  }
}
