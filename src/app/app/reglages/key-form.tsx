"use client";
import { useActionState } from "react";
import { saveAnthropicKey, type KeyState } from "./actions";

export function AnthropicKeyForm() {
  const [state, action, pending] = useActionState<KeyState, FormData>(saveAnthropicKey, {});
  return (
    <form action={action} className="mt-3 flex flex-col gap-2 sm:flex-row">
      <input name="key" type="password" className="input" placeholder="sk-ant-..." autoComplete="off" required aria-label="Clé API Anthropic" />
      <button className="btn-forest shrink-0" disabled={pending}>{pending ? "Vérification..." : "Enregistrer"}</button>
      {state.error && <p className="text-sm text-rust-dark sm:basis-full">{state.error}</p>}
      {state.ok && <p className="text-sm text-forest sm:basis-full">Clé enregistrée.</p>}
    </form>
  );
}
