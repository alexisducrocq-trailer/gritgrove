"use client";
import { useEffect } from "react";

/**
 * Connexion ouverte avant le passage à Better Auth : on l'échange une fois, en silence,
 * contre une session Better Auth. Rien ne change pour la personne connectée.
 */
export function SessionUpgrade() {
  useEffect(() => {
    fetch("/api/auth/gritgrove/reprise-session", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: "{}" }).catch(() => {});
  }, []);
  return null;
}
