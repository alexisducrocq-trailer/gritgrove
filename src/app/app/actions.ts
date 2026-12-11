"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { touchActivity } from "@/lib/activity";
import { acceptDraft, discardDraft, dropWorkoutFromDraft, type AcceptResult } from "@/lib/coach/proposals";
import { IntervalsAuthError } from "@/lib/intervals";

export async function acceptProposal(): Promise<AcceptResult> {
  const user = await requireUser();
  await touchActivity(user.id);
  try {
    const r = await acceptDraft(user.id);
    revalidatePath("/app");
    return r;
  } catch (e) {
    if (e instanceof IntervalsAuthError) return { ok: false, message: "La connexion à intervals.icu a expiré. Reconnecte-la puis valide à nouveau." };
    console.error("acceptProposal", e);
    return { ok: false, message: "intervals.icu n'a pas accepté l'envoi. Réessaie dans un instant." };
  }
}

export async function removeProposedWorkout(index: number) {
  const user = await requireUser();
  await dropWorkoutFromDraft(user.id, index);
  revalidatePath("/app");
}

export async function discardProposal() {
  const user = await requireUser();
  await discardDraft(user.id);
  revalidatePath("/app");
}
