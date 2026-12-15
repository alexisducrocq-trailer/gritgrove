"use client";
import { useActionState } from "react";
import { PasswordField } from "@/components/password-field";
import { confirmSignup, type ConfirmState } from "./actions";

export function ConfirmForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<ConfirmState, FormData>(confirmSignup, {});
  return (
    <form action={action} className="card space-y-4">
      <h1 className="font-display text-2xl text-bark">Confirme ton adresse</h1>
      <p className="text-ink/75">Dernière étape : retape le mot de passe que tu viens de choisir, et ton compte est prêt.</p>
      <input type="hidden" name="token" value={token} />
      <PasswordField name="password" label="Ton mot de passe" autoComplete="current-password" />
      {state.error && <p role="alert" className="text-sm text-rust-dark">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn-primary w-full">{pending ? "Confirmation..." : "Confirmer et commencer"}</button>
      <p className="text-sm"><a href="/mot-de-passe-oublie" className="text-ink/70 underline">Mot de passe déjà oublié ?</a></p>
    </form>
  );
}
