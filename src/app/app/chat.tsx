"use client";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CoachAvatar } from "@/components/avatar";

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

/** Une demande de semaine prend environ 30 secondes : on le dit pour que l'attente ne passe pas pour une panne. */
const isWeekRequest = (text: string) => /semaine/i.test(text) && /propose|prépare/i.test(text);

export function Chat({ initial, firstName, connected, hasPlan, hasDraft, beginner, prefill = "", noWatch = false, autoSend, hasDone = true }: {
  initial: Msg[]; firstName: string | null; connected: boolean; hasPlan: boolean; hasDraft: boolean; beginner: boolean; prefill?: string; noWatch?: boolean;
  /** Message envoyé tout seul à l'ouverture (première semaine après l'onboarding, bouton « Propose-moi ma semaine »). */
  autoSend?: string;
  /** Au moins une séance faite ou cochée : sinon, pas de « Analyse ma dernière séance ». */
  hasDone?: boolean;
}) {
  const [msgs, setMsgs] = useState<Msg[]>(initial);
  const [input, setInput] = useState(autoSend ? "" : prefill);
  const [pending, setPending] = useState<string | false>(false);
  const autoSent = useRef(false);
  const [error, setError] = useState<{ message: string; settings?: boolean } | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const router = useRouter();

  // Fait défiler la conversation seule, sans faire sauter la page vers le chat à l'ouverture.
  useEffect(() => { const el = list.current; if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" }); }, [msgs, pending]);

  // Les boutons « Faire une remarque » et « Demander une modification » pré-remplissent le champ.
  useEffect(() => {
    const onAsk = (e: Event) => {
      const text = (e as CustomEvent<string>).detail;
      setInput(text);
      field.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(() => { field.current?.focus(); field.current?.setSelectionRange(text.length, text.length); }, 300);
    };
    const onSend = (e: Event) => { void sendNow((e as CustomEvent<string>).detail); };
    window.addEventListener("gg:ask", onAsk);
    window.addEventListener("gg:send", onSend);
    document.documentElement.dataset.chat = "1";
    return () => { window.removeEventListener("gg:ask", onAsk); window.removeEventListener("gg:send", onSend); delete document.documentElement.dataset.chat; };
  }, []);

  const suggestions = hasDraft
    ? ["Pourquoi cette proposition ?", "Allège un peu la semaine prochaine"]
    : !hasPlan
      ? ["Propose-moi ma semaine à venir", "Où j'en suis par rapport à mon objectif ?"]
      : !hasDone
        ? ["Explique-moi ma première séance", "Comment savoir si je vais trop vite ?", "Je ne suis pas dispo demain"]
        : ["Analyse ma dernière séance", "Fais le bilan de ma semaine", "Je ne suis pas dispo demain", "Je me sens fatigué en ce moment"];

  // Appelé depuis les effets (événement « gg:send », envoi automatique) avec la version à jour de send.
  const sendNow = useEffectEvent((text: string) => send(text));

  async function send(text: string) {
    const message = text.trim();
    if (!message || pending) return;
    setError(null);
    setInput("");
    setMsgs((m) => [...m, { role: "user", content: message }]);
    setPending(isWeekRequest(message) ? "Je prépare ta semaine, ça prend environ 30 secondes..." : "Je regarde tes données...");
    try {
      const res = await fetch("/api/coach", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message }) });
      const data = await res.json();
      if (data.ok) {
        setMsgs((m) => [...m, { role: "assistant", content: data.reply }]);
        if (data.proposalChanged) router.refresh();
      } else {
        setMsgs((m) => m.slice(0, -1));
        setInput(message);
        setError({ message: data.message ?? "Erreur.", settings: data.error === "quota" || data.error === "bad_key" || data.error === "daily_limit" });
      }
    } catch {
      setMsgs((m) => m.slice(0, -1));
      setInput(message);
      setError({ message: "Connexion perdue. Réessaie." });
    } finally {
      setPending(false);
    }
  }

  // Envoi automatique demandé par la page (une seule fois, puis on nettoie l'adresse pour qu'un rechargement ne renvoie rien).
  useEffect(() => {
    if (!autoSend || autoSent.current) return;
    autoSent.current = true;
    void sendNow(autoSend);
    router.replace(window.location.pathname, { scroll: false });
  }, [autoSend, router]);

  return (
    <div className="card flex h-full min-h-[28rem] flex-col p-0">
      <div className="border-b border-line px-5 py-3">
        <div className="flex items-center gap-3">
          <CoachAvatar size={36} />
          <div>
            <h2 className="title-cd text-2xl">Ton coach</h2>
            <p className="text-xs text-ink/50">Il lit tes séances, te propose les prochaines et ajuste avec toi.</p>
          </div>
        </div>
      </div>
      <div ref={list} className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
        {msgs.length === 0 && (
          <div className="flex items-start gap-2">
            <CoachAvatar size={28} />
            <div className="rounded-2xl rounded-tl-sm bg-cream px-4 py-3 text-sm text-ink/85">
              <p className="mb-2">Salut{firstName ? ` ${firstName}` : ""} ! J&apos;ai ton profil sous les yeux.</p>
              <p>
                {connected
                  ? beginner
                    ? "On va y aller progressivement. Demande-moi ta semaine à venir : je regarde d'abord ce que tu fais déjà, puis je te propose des séances simples. Tu pourras les commenter avant de valider."
                    : "Demande-moi ta semaine à venir : je pars de ton historique réel, je te propose les séances, tu les commentes si besoin, et elles partent sur ta montre quand tu valides."
                  : noWatch
                    ? "Demande-moi ta semaine à venir : je pars de ce que tu m'as dit sur toi et je te propose des séances simples, en minutes et en sensations. Tu les valides, elles restent dans ton plan et tu les coches quand elles sont faites."
                    : "Demande-moi ta semaine à venir : je pars de ce que tu m'as dit sur toi et je te propose des séances. Tu les commentes si besoin, et au moment de valider on relie ta montre pour les y envoyer."}
              </p>
            </div>
          </div>
        )}
        {msgs.map((m, i) => m.role === "user" && m.content.startsWith("[") ? (
          <p key={i} className="text-center text-xs text-ink/40">{m.content.replace(/^\[|\]$/g, "")}</p>
        ) : (
          <div key={i} className={`flex items-start gap-2 ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            {m.role === "assistant" && <CoachAvatar size={28} />}
            <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${m.role === "user" ? "rounded-tr-sm bg-night text-white" : "rounded-tl-sm bg-paper text-ink"}`}>
              {m.role === "assistant" ? <Rich text={m.content} /> : m.content}
            </div>
          </div>
        ))}
        {pending && (
          <div className="flex items-start gap-2">
            <CoachAvatar size={28} />
            <div className="rounded-2xl rounded-tl-sm bg-paper px-4 py-2.5 text-sm text-ink/60">{pending}</div>
          </div>
        )}
      </div>
      {error && (
        <p className="mx-5 mb-2 rounded-lg bg-cream px-3 py-2 text-sm text-rust-dark">
          {error.message} {error.settings && <Link href="/app/reglages" className="font-semibold underline">Ouvrir les réglages</Link>}
        </p>
      )}
      <div className="flex flex-wrap gap-2 px-5 pb-2">
        {suggestions.map((s) => (
          <button key={s} type="button" disabled={Boolean(pending)} onClick={() => send(s)}
            className="rounded-full bg-cream px-3 py-1.5 text-xs font-semibold text-bark hover:bg-peach/50 disabled:opacity-50">{s}</button>
        ))}
      </div>
      <form className="flex gap-2 border-t border-line p-3" onSubmit={(e) => { e.preventDefault(); send(input); }}>
        <textarea ref={field} value={input} onChange={(e) => setInput(e.target.value)} rows={2} maxLength={1500} placeholder="Écris à ton coach..."
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); } }}
          className="input min-h-11 resize-none py-2.5" aria-label="Message au coach" />
        <button type="submit" className="btn-primary px-4" disabled={Boolean(pending) || !input.trim()}>Envoyer</button>
      </form>
      <p className="px-5 pb-3 text-[11px] text-ink/40">Le coach peut se tromper et ne remplace pas un avis médical.</p>
    </div>
  );
}
