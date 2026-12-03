"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type Msg = { role: "user" | "assistant"; content: string };

// Mise en forme minimale : paragraphes, listes à tirets, gras **x**.
function Rich({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/);
  const inline = (s: string) =>
    s.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
      part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : <span key={i}>{part}</span>,
    );
  return (
    <>
      {blocks.map((b, i) => {
        const lines = b.split("\n");
        if (lines.every((l) => /^\s*[-*] /.test(l))) {
          return <ul key={i} className="mb-2 list-disc pl-5">{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*[-*] /, ""))}</li>)}</ul>;
        }
        return <p key={i} className="mb-2 last:mb-0">{lines.map((l, j) => <span key={j}>{j > 0 && <br />}{inline(l.replace(/^#+\s*/, ""))}</span>)}</p>;
      })}
    </>
  );
}

export function Chat({ initial, firstName, connected, hasPlan }: { initial: Msg[]; firstName: string | null; connected: boolean; hasPlan: boolean }) {
  const [msgs, setMsgs] = useState<Msg[]>(initial);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<{ message: string; settings?: boolean } | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs, pending]);

  const suggestions = !hasPlan
    ? ["Prépare mes deux prochaines semaines", "Où j'en suis par rapport à mon objectif ?"]
    : ["Analyse ma dernière séance", "Fais le bilan de ma semaine", "Je suis indisponible demain", "Je me sens fatigué en ce moment"];

  async function send(text: string) {
    const message = text.trim();
    if (!message || pending) return;
    setError(null);
    setInput("");
    setMsgs((m) => [...m, { role: "user", content: message }]);
    setPending(true);
    try {
      const res = await fetch("/api/coach", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message }) });
      const data = await res.json();
      if (data.ok) {
        setMsgs((m) => [...m, { role: "assistant", content: data.reply }]);
        if (data.changedCalendar) router.refresh();
      } else {
        setMsgs((m) => m.slice(0, -1));
        setInput(message);
        setError({ message: data.message ?? "Erreur.", settings: data.error === "quota" || data.error === "bad_key" });
      }
    } catch {
      setMsgs((m) => m.slice(0, -1));
      setInput(message);
      setError({ message: "Connexion perdue. Réessayez." });
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="card flex h-full min-h-[28rem] flex-col p-0">
      <div className="border-b border-forest/10 px-5 py-3">
        <h2 className="font-display text-lg text-forest">Votre coach</h2>
        <p className="text-xs text-ink/50">Il lit vos séances et écrit les prochaines dans votre calendrier.</p>
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
        {msgs.length === 0 && (
          <div className="rounded-xl bg-cream p-4 text-sm text-ink/85">
            <p className="mb-2">Bonjour{firstName ? ` ${firstName}` : ""}. J&apos;ai votre profil sous les yeux.</p>
            <p>
              {connected
                ? "Demandez-moi de préparer vos deux prochaines semaines : je regarde d'abord votre historique pour partir d'un niveau réaliste, puis j'écris les séances dans votre calendrier."
                : "Reliez intervals.icu pour que je voie vos séances et puisse les envoyer sur votre montre. En attendant, vous pouvez déjà me poser vos questions."}
            </p>
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[88%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${m.role === "user" ? "bg-forest text-white" : "bg-sand text-ink"}`}>
              {m.role === "assistant" ? <Rich text={m.content} /> : m.content}
            </div>
          </div>
        ))}
        {pending && (
          <div className="flex justify-start">
            <div className="rounded-2xl bg-sand px-4 py-2.5 text-sm text-ink/60">Le coach regarde vos données...</div>
          </div>
        )}
        <div ref={bottom} />
      </div>
      {error && (
        <p className="mx-5 mb-2 rounded-lg bg-cream px-3 py-2 text-sm text-rust-dark">
          {error.message} {error.settings && <Link href="/app/reglages" className="font-semibold underline">Ouvrir les réglages</Link>}
        </p>
      )}
      <div className="flex flex-wrap gap-2 px-5 pb-2">
        {suggestions.map((s) => (
          <button key={s} type="button" disabled={pending} onClick={() => send(s)}
            className="rounded-full border border-forest/20 bg-white px-3 py-1 text-xs text-forest hover:bg-cream disabled:opacity-50">{s}</button>
        ))}
      </div>
      <form className="flex gap-2 border-t border-forest/10 p-3" onSubmit={(e) => { e.preventDefault(); send(input); }}>
        <textarea value={input} onChange={(e) => setInput(e.target.value)} rows={1} placeholder="Écrivez au coach..."
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }}
          className="input min-h-11 resize-none py-2.5" aria-label="Message au coach" />
        <button type="submit" className="btn-primary px-4" disabled={pending || !input.trim()}>Envoyer</button>
      </form>
      <p className="px-5 pb-3 text-[11px] text-ink/40">Le coach peut se tromper et ne remplace pas un avis médical.</p>
    </div>
  );
}
