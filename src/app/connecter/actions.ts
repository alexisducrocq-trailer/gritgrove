"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { IntervalsClient, saveConnection } from "@/lib/intervals";
import { sendLocalPlanToIntervals } from "@/lib/local-plan";

export type KeyState = { error?: string };

export async function connectWithApiKey(_p: KeyState, form: FormData): Promise<KeyState> {
  const user = await requireUser();
  const parsed = z.object({
    athleteId: z.string().trim().regex(/^i?\d+$/i, "Identifiant attendu au format i12345"),
    apiKey: z.string().trim().min(10).max(200),
  }).safeParse({ athleteId: form.get("athleteId"), apiKey: form.get("apiKey") });
  if (!parsed.success) return { error: "Vérifie l'identifiant (format i12345) et la clé." };
  const athleteId = parsed.data.athleteId.toLowerCase().startsWith("i") ? parsed.data.athleteId.toLowerCase() : `i${parsed.data.athleteId}`;
  let name: string | undefined;
  try {
    const a = await IntervalsClient.checkApiKey(athleteId, parsed.data.apiKey);
    name = a.name;
  } catch {
    return { error: "intervals.icu refuse cette clé ou cet identifiant. Recopie-les depuis tes réglages intervals.icu." };
  }
  await saveConnection(user.id, { method: "apikey", athleteId, athleteName: name, secret: parsed.data.apiKey });
  await sendLocalPlanToIntervals(user.id).catch((e) => console.error("Envoi du plan local vers intervals.icu", e));
  redirect("/app?bienvenue=1");
}
