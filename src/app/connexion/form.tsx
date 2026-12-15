"use client";
import Link from "next/link";
import { useActionState } from "react";
import { PasswordField } from "@/components/password-field";
import { authClient, authErrorMessage } from "@/lib/auth-client";
import { rememberParcours } from "./actions";

// email : renvoyé en cas d'erreur pour que le champ reste rempli (React vide le formulaire après chaque envoi).
export type LoginState = { status: "idle" | "sent" | "error"; message?: string; email?: string };

const BAD_EMAIL = "Cette adresse email ne semble pas valide.";
const SEND_FAILED = "L'envoi a échoué. Réessaie dans un instant.";
const field = (form: FormData, name: string) => String(form.get(name) ?? "");
const looksLikeEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) && s.length <= 200;

/** Connexion avec email et mot de passe. */
async function signIn(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = field(form, "email").trim().slice(0, 200);
  const password = field(form, "password").slice(0, 200);
  if (!looksLikeEmail(email)) return { status: "error", message: BAD_EMAIL, email };
  if (!password) return { status: "error", message: "Tape ton mot de passe.", email };
  await rememberParcours(field(form, "parcours"));
  const { error } = await authClient.signIn.email({ email, password, callbackURL: "/auth/suite" });
  if (error) return { status: "error", message: authErrorMessage(error), email };
  // Rechargement complet voulu : les pages serveur relisent le nouveau cookie de session.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign("/auth/suite");
  return { status: "idle", email };
}

/** Connexion sans mot de passe : lien envoyé par email. */
async function sendLink(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = field(form, "email").trim();
  if (!looksLikeEmail(email)) return { status: "error", message: BAD_EMAIL };
  await rememberParcours(field(form, "parcours"));
  const { error } = await authClient.signIn.magicLink({ email, callbackURL: "/auth/suite" });
  if (error) return { status: "error", message: error.status === 429 ? authErrorMessage(error) : SEND_FAILED };
  return { status: "sent" };
}

/** Création de compte : email et mot de passe, puis confirmation de l'adresse par email. */
async function signUp(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = field(form, "email").trim().slice(0, 200);
  const password = field(form, "password");
  if (!looksLikeEmail(email)) return { status: "error", message: BAD_EMAIL, email };
  await rememberParcours(field(form, "parcours"));
  const { error } = await authClient.signUp.email({ email, password, name: "" });
  if (error) return { status: "error", message: authErrorMessage(error), email };
  return { status: "sent" };
}

/** Mot de passe oublié : lien de réinitialisation par email. */
async function forgotPassword(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = field(form, "email").trim();
  if (!looksLikeEmail(email)) return { status: "error", message: BAD_EMAIL };
  const { error } = await authClient.requestPasswordReset({ email });
  if (error) return { status: "error", message: error.status === 429 ? authErrorMessage(error) : SEND_FAILED };
  return { status: "sent" };
}

function Sent({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="card bg-cream">
      <h2 className="font-display text-xl text-bark">{title}</h2>
      <p className="mt-2 text-ink/80">{children}</p>
    </div>
  );
}

function ErrorLine({ state }: { state: LoginState }) {
  return state.status === "error" ? <p role="alert" className="text-sm text-rust-dark">{state.message}</p> : null;
}

function EmailField({ value }: { value?: string }) {
  return (
    <div>
      <label htmlFor="email" className="label">Ton email</label>
      <input id="email" name="email" type="email" required autoComplete="email" placeholder="prenom@exemple.fr" className="input" defaultValue={value} />
    </div>
  );
}

export function PasswordLoginForm({ parcours }: { parcours: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(signIn, { status: "idle" });
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="parcours" value={parcours} />
      <EmailField value={state.email} />
      <PasswordField name="password" label="Ton mot de passe" autoComplete="current-password" />
      <ErrorLine state={state} />
      <button type="submit" disabled={pending} className="btn-primary w-full">{pending ? "Connexion..." : "Me connecter"}</button>
      <p className="text-sm"><Link href="/mot-de-passe-oublie" className="text-ink/70 underline">Mot de passe oublié ?</Link></p>
    </form>
  );
}

export function LoginForm({ parcours }: { parcours: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(sendLink, { status: "idle" });
  if (state.status === "sent") {
    return (
      <Sent title="Regarde tes emails">
        Si l&apos;adresse est valide, un lien de connexion vient de partir. Il est valable 20 minutes. Pense à vérifier les indésirables.
      </Sent>
    );
  }
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="parcours" value={parcours} />
      <div>
        <label htmlFor="email-lien" className="label">Ton email</label>
        <input id="email-lien" name="email" type="email" required autoComplete="email" placeholder="prenom@exemple.fr" className="input" />
      </div>
      <ErrorLine state={state} />
      <button type="submit" disabled={pending} className="btn-ghost w-full">{pending ? "Envoi..." : "Recevoir un lien de connexion"}</button>
      <p className="text-xs text-ink/60">On t&apos;envoie un lien valable 20 minutes. Ouvre-le sur l&apos;appareil où tu veux utiliser l&apos;app.</p>
    </form>
  );
}

export function SignupForm({ parcours }: { parcours: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(signUp, { status: "idle" });
  if (state.status === "sent") {
    return (
      <Sent title="Confirme ton adresse">
        Un email vient de partir pour confirmer ton adresse. Clique sur le lien qu&apos;il contient (valable 24 heures) et ton compte sera prêt.
        Pense à vérifier les indésirables.
      </Sent>
    );
  }
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="parcours" value={parcours} />
      <EmailField value={state.email} />
      <PasswordField name="password" label="Choisis un mot de passe" autoComplete="new-password" />
      <ErrorLine state={state} />
      <button type="submit" disabled={pending} className="btn-primary w-full">{pending ? "Création..." : "Créer mon compte"}</button>
      <p className="text-xs text-ink/60">On t&apos;envoie un email pour confirmer ton adresse, une seule fois. Ensuite, tu te connectes avec ton mot de passe.</p>
    </form>
  );
}

export function ForgotForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(forgotPassword, { status: "idle" });
  if (state.status === "sent") {
    return (
      <Sent title="Regarde tes emails">
        Si un compte existe avec cette adresse, un lien pour choisir un nouveau mot de passe vient de partir. Il est valable une heure.
        Pense à vérifier les indésirables.
      </Sent>
    );
  }
  return (
    <form action={action} className="space-y-4">
      <EmailField />
      <ErrorLine state={state} />
      <button type="submit" disabled={pending} className="btn-primary w-full">{pending ? "Envoi..." : "Recevoir le lien"}</button>
    </form>
  );
}
