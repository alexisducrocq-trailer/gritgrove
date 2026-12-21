"use client";
import { useRouter } from "next/navigation";

/**
 * Pré-remplit le champ du chat (écouté par <Chat />). Si le chat n'est pas affiché
 * (téléphone, autre onglet), ouvre l'onglet Coach avec le message pré-rempli.
 */
export function useAskCoach() {
  const router = useRouter();
  /** `send` : envoie la question tout de suite au lieu de seulement pré-remplir le champ. */
  return (text: string, { send = false }: { send?: boolean } = {}) => {
    const chatVisible = document.documentElement.dataset.chat === "1" && document.getElementById("coach")?.offsetParent != null;
    if (!chatVisible) {
      router.push(`/app/coach?q=${encodeURIComponent(text)}${send ? "&envoyer=1" : ""}`);
      return;
    }
    window.dispatchEvent(new CustomEvent(send ? "gg:send" : "gg:ask", { detail: text }));
  };
}

export function AskButton({ text, label, className, send = false }: { text: string; label: string; className?: string; send?: boolean }) {
  const ask = useAskCoach();
  return (
    <button type="button" onClick={() => ask(text, { send })}
      className={className ?? "text-xs font-medium text-rust-dark underline-offset-2 hover:underline"}>
      {label}
    </button>
  );
}
