"use client";

/** Pré-remplit le champ du chat (écouté par <Chat />). */
export function askCoach(text: string) {
  window.dispatchEvent(new CustomEvent("gg:ask", { detail: text }));
}

export function AskButton({ text, label, className }: { text: string; label: string; className?: string }) {
  return (
    <button type="button" onClick={() => askCoach(text)}
      className={className ?? "text-xs font-medium text-rust-dark underline-offset-2 hover:underline"}>
      {label}
    </button>
  );
}
