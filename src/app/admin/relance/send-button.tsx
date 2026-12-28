"use client";

import { useFormStatus } from "react-dom";

/** Bouton d'envoi désactivé pendant l'envoi. */
export function SendButton({ label, className = "btn-primary" }: { label: string; className?: string }) {
  const { pending } = useFormStatus();
  return <button type="submit" disabled={pending} className={className}>{pending ? "Envoi en cours..." : label}</button>;
}
