"use client";
import { useActionState } from "react";
import { PasswordField } from "@/components/password-field";
import { authClient, authErrorMessage } from "@/lib/auth-client";
import { setFirstPassword, type PasswordState } from "./actions";

/** Changement de mot de passe : appel direct à Better Auth (limite d'essais par adresse IP comprise). */
async function changePassword(_p: PasswordState, form: FormData): Promise<PasswordState> {
  const { error } = await authClient.changePassword({
    currentPassword: String(form.get("current") ?? "").slice(0, 200),
    newPassword: String(form.get("password") ?? ""),
    revokeOtherSessions: true,
  });
  if (!error) return { ok: true };
  if (error.code === "INVALID_PASSWORD") return { error: "Ton mot de passe actuel n'est pas le bon." };
  return { error: authErrorMessage(error) };
}

export function PasswordForm({ hasPassword }: { hasPassword: boolean }) {
  const [state, action, pending] = useActionState<PasswordState, FormData>(hasPassword ? changePassword : setFirstPassword, {});
  if (state.ok) return <p className="mt-3 text-sm text-bark">Mot de passe enregistré. Tes autres appareils ont été déconnectés.</p>;
  const form = (
    <form action={action} className="mt-3 space-y-3">
      {hasPassword && <PasswordField name="current" id="mdp-actuel" label="Mot de passe actuel" autoComplete="current-password" />}
      <PasswordField name="password" id="mdp-nouveau" label={hasPassword ? "Nouveau mot de passe" : "Mot de passe"} autoComplete="new-password" />
      {state.error && <p role="alert" className="text-sm text-rust-dark">{state.error}</p>}
      <button className="btn-ghost" disabled={pending}>{pending ? "Enregistrement..." : "Enregistrer"}</button>
    </form>
  );
  if (!hasPassword) return form;
  return (
    <details className="mt-3 text-sm" open={Boolean(state.error)}>
      <summary className="cursor-pointer font-medium text-bark">Changer mon mot de passe</summary>
      {form}
    </details>
  );
}
