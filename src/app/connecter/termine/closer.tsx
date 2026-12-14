"use client";
import { useEffect } from "react";

export function Closer({ ok, error }: { ok: boolean; error?: string }) {
  useEffect(() => {
    if (window.opener && !window.opener.closed) {
      window.opener.postMessage({ type: "gg-intervals", ok, error }, window.location.origin);
      window.close();
    } else {
      // Fenêtre ouverte sans lien avec l'app (navigateur mobile par exemple) : on revient dans l'app.
      window.location.replace(ok ? "/app?bienvenue=1" : `/connecter?erreur=${error ?? "refus"}`);
    }
  }, [ok, error]);
  return null;
}
