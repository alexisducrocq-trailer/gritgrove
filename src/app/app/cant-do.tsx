"use client";
import { useState } from "react";
import { useAskCoach } from "./ask";

const REASONS = [
  ["pas le temps", "Pas le temps"],
  ["pas en forme ou malade", "Pas en forme ou malade"],
  ["une douleur", "Une douleur"],
] as const;

/**
 * « Je ne peux pas la faire » : trois raisons rapides, puis le coach réorganise la semaine
 * (une séance sautée ne se rattrape pas mécaniquement, règle déjà dans son prompt).
 */
export function CantDoLink({ name, day, className, chipClassName }: { name: string; day: string; className?: string; chipClassName?: string }) {
  const [open, setOpen] = useState(false);
  const ask = useAskCoach();
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={className ?? "text-xs font-medium text-ink/60 underline-offset-2 hover:underline"}>
        Je ne peux pas la faire
      </button>
    );
  }
  return (
    <div className="space-y-1.5">
      <p className={className ?? "text-xs text-ink/60"}>Pourquoi ? Le coach réorganise ta semaine, sans rattraper la séance à tout prix.</p>
      <div className="flex flex-wrap gap-1.5">
        {REASONS.map(([why, label]) => (
          <button key={why} type="button"
            onClick={() => ask(`Je ne peux pas faire la séance « ${name} » du ${day} : ${why}. Peux-tu réorganiser ma semaine ?`)}
            className={chipClassName ?? "rounded-full border border-bark/15 bg-white px-3 py-1 text-xs font-semibold text-bark hover:bg-cream"}>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
