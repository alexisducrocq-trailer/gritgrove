"use client";
import { useActionState } from "react";
import { connectWithApiKey, type KeyState } from "./actions";

export function KeyForm() {
  const [state, action, pending] = useActionState<KeyState, FormData>(connectWithApiKey, {});
  return (
    <form action={action} className="mt-4 space-y-3">
      <div>
        <label className="label" htmlFor="athleteId">Identifiant athlète</label>
        <input id="athleteId" name="athleteId" className="input" placeholder="i123456" required autoComplete="off" />
      </div>
      <div>
        <label className="label" htmlFor="apiKey">Clé API</label>
        <input id="apiKey" name="apiKey" type="password" className="input" required autoComplete="off" />
      </div>
      {state.error && <p className="text-sm text-rust-dark">{state.error}</p>}
      <button className="btn-forest w-full" disabled={pending}>{pending ? "Vérification..." : "Connecter avec ma clé"}</button>
    </form>
  );
}
