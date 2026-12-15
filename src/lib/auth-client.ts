"use client";
import { createAuthClient } from "better-auth/react";
import { magicLinkClient } from "better-auth/client/plugins";

export const authClient = createAuthClient({ plugins: [magicLinkClient()] });

/** Traduit une erreur de Better Auth en phrase pour l'utilisateur. */
export function authErrorMessage(error: { code?: string; message?: string; status?: number } | null | undefined): string {
  if (!error) return "Une erreur est survenue. Réessaie dans un instant.";
  if (error.status === 429 && error.code !== "COMPTE_BLOQUE") return "Trop d'essais depuis cette connexion. Attends une minute puis réessaie.";
  switch (error.code) {
    case "COMPTE_BLOQUE":
    case "MOT_DE_PASSE_REFUSE":
      return error.message ?? "Ce mot de passe ne convient pas.";
    case "INVALID_EMAIL_OR_PASSWORD":
      return "Email ou mot de passe incorrect. Si tu te connectais jusqu'ici par lien email, choisis d'abord un mot de passe avec « Mot de passe oublié ».";
    case "EMAIL_NOT_VERIFIED":
      return "Ton adresse n'est pas encore confirmée. On vient de te renvoyer l'email de confirmation.";
    case "INVALID_EMAIL":
      return "Cette adresse email ne semble pas valide.";
    case "PASSWORD_TOO_SHORT":
      return "Choisis un mot de passe d'au moins 8 caractères.";
    case "PASSWORD_TOO_LONG":
      return "Ton mot de passe ne doit pas dépasser 200 caractères.";
    case "INVALID_TOKEN":
      return "Ce lien a expiré ou a déjà servi. Demande-en un nouveau.";
    default:
      return "Une erreur est survenue. Réessaie dans un instant.";
  }
}
