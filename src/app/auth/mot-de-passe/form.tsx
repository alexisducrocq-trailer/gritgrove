"use client";
import { useActionState } from "react";
import { PasswordField } from "@/components/password-field";
import { chooseNewPassword, type ResetState } from "./actions";

export function NewPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<ResetState, FormData>(chooseNewPassword, {});
  return (
    <form action={action} className="card space-y-4">
      <h1 className="font-display text-2xl text-bark">Choisis ton mot de passe</h1>
      <p className="text-ink/75">Il remplace l&apos;ancien. Par sécurité, tes autres appareils seront déconnectés.</p>
      <input type="hidden" name="token" value={token} />
      <PasswordField name="password" label="Nouveau mot de passe" autoComplete="new-password" />
      {state.error && <p role="alert" className="text-sm text-rust-dark">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn-primary w-full">{pending ? "Enregistrement..." : "Enregistrer et me connecter"}</button>
    </form>
  );
}
