"use client";
import { useRouter } from "next/navigation";

/**
 * Pré-remplit le champ du chat (écouté par <Chat />). Si le chat n'est pas affiché
 * (téléphone, autre onglet), ouvre l'onglet Coach avec le message pré-rempli.
 */
export function useAskCoach() {
  const router = useRouter();
  return (text: string) => {
    const chatVisible = document.documentElement.dataset.chat === "1" && document.getElementById("coach")?.offsetParent != null;
    if (!chatVisible) {
      router.push(`/app/coach?q=${encodeURIComponent(text)}`);
      return;
    }
    window.dispatchEvent(new CustomEvent("gg:ask", { detail: text }));
  };
}

export function AskButton({ text, label, className }: { text: string; label: string; className?: string }) {
  const ask = useAskCoach();
  return (
    <button type="button" onClick={() => ask(text)}
      className={className ?? "text-xs font-medium text-rust-dark underline-offset-2 hover:underline"}>
      {label}
    </button>
  );
}
