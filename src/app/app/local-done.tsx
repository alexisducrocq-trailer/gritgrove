"use client";
import { useTransition } from "react";
import { markLocalWorkout } from "./actions";

/** Bouton « Je l'ai faite » pour une séance gardée dans GritGrove (pas de montre pour la remonter). */
export function LocalDoneButton({ id, done = false, className }: { id: string; done?: boolean; className?: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} onClick={() => start(() => markLocalWorkout(id, !done))}
      className={className ?? "btn-primary w-full"}>
      {pending ? "..." : done ? "Finalement non, pas faite" : "Je l'ai faite"}
    </button>
  );
}
