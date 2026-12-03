"use client";
import { useActionState } from "react";
import { sendLink, type LoginState } from "./actions";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(sendLink, { status: "idle" });
  if (state.status === "sent") {
    return (
      <div className="card bg-cream">
        <h2 className="font-display text-xl text-forest">Regardez vos emails</h2>
        <p className="mt-2 text-ink/80">
          Si l&apos;adresse est valide, un lien de connexion vient de partir. Il est valable 20 minutes. Pensez à vérifier les indésirables.
        </p>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-4">
      <div>
        <label htmlFor="email" className="label">Votre email</label>
        <input id="email" name="email" type="email" required autoComplete="email" placeholder="prenom@exemple.fr" className="input" />
      </div>
      {state.status === "error" && <p className="text-sm text-rust-dark">{state.message}</p>}
      <button type="submit" disabled={pending} className="btn-primary w-full">
        {pending ? "Envoi..." : "Recevoir mon lien de connexion"}
      </button>
      <p className="text-xs text-ink/60">Pas de mot de passe : on vous envoie un lien à chaque connexion. Le compte est créé au premier lien.</p>
    </form>
  );
}
