"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type Watch = "montre" | "telephone" | "aucun";

/** Ouvre une page dans une fenêtre à côté de GritGrove. Renvoie false si le navigateur l'a bloquée. */
function openBeside(url: string, name: string) {
  const w = 520, h = Math.min(820, window.screen.availHeight - 60);
  const left = Math.max(0, window.screen.availWidth - w - 20);
  const win = window.open(url, name, `popup=yes,width=${w},height=${h},left=${left},top=30`);
  if (win) win.focus();
  return Boolean(win);
}

const STEPS = ["Ton compte", "Ta montre", "L'autorisation"];

/**
 * Relier intervals.icu sans quitter GritGrove : les pages d'intervals.icu s'ouvrent dans une fenêtre
 * à côté, le pas-à-pas reste ici, et l'autorisation revient toute seule dans l'app.
 */
export function ConnectDialog({ label, className, watch, oauthReady, startStep = 0, onConnected }: {
  label: string; className?: string; watch: Watch; oauthReady: boolean; startStep?: number; onConnected?: () => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(startStep);
  const [opened, setOpened] = useState<Record<number, boolean>>({});
  const [status, setStatus] = useState<"idle" | "waiting" | "ok" | "error">("idle");
  const dialog = useRef<HTMLDialogElement>(null);
  const done = useRef(onConnected);
  useEffect(() => { done.current = onConnected; }, [onConnected]);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (e.origin !== window.location.origin || e.data?.type !== "gg-intervals") return;
      if (e.data.ok) {
        setStatus("ok");
        router.refresh();
        if (done.current) setTimeout(() => { setOpen(false); done.current?.(); }, 900);
      } else setStatus("error");
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [router]);

  function go(url: string, i: number) {
    if (!openBeside(url, "intervals")) { window.location.href = url; return; }
    setOpened({ ...opened, [i]: true });
  }
  function authorize() {
    setStatus("waiting");
    // Route d'API (redirection vers intervals.icu), pas une page Next : navigation complète voulue.
    if (!openBeside("/api/intervals/authorize?fenetre=1", "intervals")) router.push("/api/intervals/authorize");
  }

  return (
    <>
      <button type="button" className={className ?? "btn-primary"} onClick={() => { setStep(startStep); setStatus("idle"); setOpen(true); }}>{label}</button>
      <dialog ref={dialog} onClose={() => setOpen(false)}
        className="m-auto w-[min(34rem,calc(100vw-1.5rem))] rounded-[22px] border border-line bg-white p-0 text-ink backdrop:bg-night/50">
        <div className="space-y-4 p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.08em] text-rust-dark">Relier ta montre, environ 5 minutes</p>
              <h2 className="title-cd mt-1 text-3xl">{status === "ok" ? "C'est relié" : STEPS[step]}</h2>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="rounded-full border border-line px-3 py-1 text-sm">Fermer</button>
          </div>

          <ol className="grid grid-cols-3 gap-1.5" aria-label="Étapes">
            {STEPS.map((s, i) => (
              <li key={s} className={`h-1.5 rounded-full ${status === "ok" || i < step ? "bg-rust" : i === step ? "bg-peach" : "bg-line"}`} title={s} />
            ))}
          </ol>

          {status === "ok" ? (
            <p className="text-sm">GritGrove voit maintenant tes séances. {onConnected ? "J'envoie ta semaine sur ta montre." : "Le coach peut s'appuyer sur ton historique."}</p>
          ) : step === 0 ? (
            <div className="space-y-3 text-sm leading-relaxed">
              <p>intervals.icu est le service gratuit qui fait le lien entre GritGrove et ta montre : il récupère tes sorties et envoie sur ta montre les séances que tu valides.</p>
              <p>On ouvre son inscription dans une fenêtre à côté, GritGrove reste ici. Un email et un mot de passe suffisent. Une fois inscrit, reviens sur cette fenêtre.</p>
              <div className="flex flex-wrap gap-2 pt-1">
                <button type="button" className="btn-primary" onClick={() => go("https://intervals.icu/", 0)}>Créer mon compte intervals.icu</button>
                {opened[0]
                  ? <button type="button" className="btn-ghost" onClick={() => setStep(1)}>C&apos;est fait</button>
                  : <button type="button" className="btn-ghost" onClick={() => setStep(1)}>J&apos;ai déjà un compte</button>}
              </div>
            </div>
          ) : step === 1 ? (
            <div className="space-y-3 text-sm leading-relaxed">
              {watch === "montre" ? (
                <p>Dans la fenêtre intervals.icu, ouvre Settings, puis la partie Connections, et connecte la marque de ta montre (Garmin, Coros, Suunto, Polar, Wahoo...). Pour Garmin, active aussi l&apos;envoi des entraînements planifiés : c&apos;est ce qui fait arriver les séances du coach sur ta montre.</p>
              ) : (
                <p>Tu enregistres tes sorties avec Strava ? Strava interdit à intervals.icu de me les transmettre : tu coches donc tes séances ici, une fois faites. Si tu as une montre, connecte-la dans Settings, partie Connections.</p>
              )}
              <p className="text-muted">Tu peux aussi le faire plus tard : GritGrove fonctionne déjà, ton historique arrivera ensuite.</p>
              <p className="text-muted">Tu veux récupérer tes anciennes séances ? Un guide pour <a href="/guides/importer-historique-garmin" target="_blank" rel="noopener" className="underline">Garmin</a>, un pour <a href="/guides/importer-historique-coros-wahoo" target="_blank" rel="noopener" className="underline">Coros et Wahoo</a>, un autre pour <a href="/guides/importer-historique-strava" target="_blank" rel="noopener" className="underline">Strava</a>.</p>
              <div className="flex flex-wrap gap-2 pt-1">
                <button type="button" className="btn-primary" onClick={() => go("https://intervals.icu/settings", 1)}>Ouvrir les réglages intervals.icu</button>
                <button type="button" className="btn-ghost" onClick={() => setStep(2)}>{opened[1] ? "C'est fait" : "Plus tard"}</button>
              </div>
            </div>
          ) : (
            <div className="space-y-3 text-sm leading-relaxed">
              {oauthReady ? (
                <>
                  <p>Dernière étape : intervals.icu te demande si tu autorises GritGrove. Les bonnes cases sont déjà cochées, laisse-les telles quelles. Sur la ligne Calendrier, « Lire » et « Mettre à jour » doivent être cochées toutes les deux. Appuie sur OK : la fenêtre se ferme et tu reviens ici.</p>
                  <p className="text-muted">GritGrove n&apos;écrit dans ton calendrier que les séances que tu as validées. Tu peux retirer cet accès à tout moment.</p>
                  {status === "waiting" && <p className="font-semibold text-bark">En attente de ta réponse dans la fenêtre intervals.icu...</p>}
                  {status === "error" && <p className="font-semibold text-rust-dark">La connexion n&apos;a pas abouti. Tu peux réessayer.</p>}
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button type="button" className="btn-primary" onClick={authorize}>Autoriser GritGrove</button>
                    <button type="button" className="btn-ghost" onClick={() => setStep(1)}>Retour</button>
                  </div>
                </>
              ) : (
                <>
                  <p>La connexion en un clic arrive très bientôt. En attendant, la page suivante t&apos;explique comment relier ton compte avec une clé.</p>
                  <a href="/connecter" className="btn-primary">Continuer</a>
                </>
              )}
              <p className="text-xs text-muted">Rien ne s&apos;ouvre ? Ton navigateur bloque peut-être les fenêtres : <a href="/connecter" className="underline">utilise la page de connexion</a>.</p>
            </div>
          )}
        </div>
      </dialog>
    </>
  );
}
