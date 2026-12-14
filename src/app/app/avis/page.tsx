import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { sendEmail, escapeHtml } from "@/lib/email";
import { AppHeader } from "../nav";

export const metadata = { title: "Donner mon avis" };

async function sendFeedback(form: FormData) {
  "use server";
  const user = await requireUser();
  const message = String(form.get("message") ?? "").trim().slice(0, 3000);
  const page = String(form.get("page") ?? "").slice(0, 100) || null;
  if (message.length < 3) redirect("/app/avis?erreur=1");
  await db.insert(schema.betaFeedback).values({ userId: user.id, message, page });
  const to = process.env.COACH_CONTACT_EMAIL;
  if (to) {
    await sendEmail({
      to, replyTo: user.email,
      subject: `GritGrove bêta : avis de ${user.email}`,
      text: `De : ${user.email}\nÉcran : ${page ?? "non précisé"}\n\n${message}`,
      html: `<p>De : ${escapeHtml(user.email)}<br>Écran : ${escapeHtml(page ?? "non précisé")}</p><p>${escapeHtml(message).replace(/\n/g, "<br>")}</p>`,
    }).catch((e) => console.error("[avis] email non envoyé", e instanceof Error ? e.message : e));
  }
  redirect("/app/avis?envoye=1");
}

export default async function AvisPage({ searchParams }: PageProps<"/app/avis">) {
  await requireUser();
  const sp = await searchParams;
  return (
    <div className="flex min-h-full flex-col">
      <AppHeader />
      <main className="mx-auto w-full max-w-xl space-y-5 px-4 py-8">
        <h1 className="font-display text-3xl font-bold text-bark">Donner mon avis</h1>
        <p className="text-ink/80">
          GritGrove est en bêta : chaque remarque compte. Un bug, un texte pas clair, une séance qui ne te va pas, une idée : écris-le comme ça vient.
          Alexis lit tout et peut te répondre par email.
        </p>
        {sp.envoye === "1" ? (
          <div className="card bg-cream">
            <p className="font-semibold text-bark">Merci, c&apos;est bien reçu.</p>
            <p className="mt-1 text-sm text-ink/75">Tu peux revenir ici quand tu veux pour en ajouter.</p>
          </div>
        ) : (
          <form action={sendFeedback} className="card space-y-4">
            <div>
              <label className="label" htmlFor="page">Ça concerne</label>
              <select id="page" name="page" className="input" defaultValue="">
                <option value="">Général</option>
                <option value="Inscription et onboarding">L&apos;inscription et les premières questions</option>
                <option value="Connexion intervals.icu">La connexion à intervals.icu</option>
                <option value="Conversation avec le coach">La conversation avec le coach</option>
                <option value="Propositions de séances">Les propositions de séances</option>
                <option value="Carnet et calendrier">Le carnet et le calendrier</option>
                <option value="Emails">Les emails</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="message">Ton avis</label>
              <textarea id="message" name="message" required minLength={3} className="input min-h-36" placeholder="Ex. Je n'ai pas compris à quoi sert le chiffre « Fraîcheur »." />
            </div>
            {sp.erreur === "1" && <p className="text-sm text-rust-dark">Écris quelques mots avant d&apos;envoyer.</p>}
            <button className="btn-primary w-full">Envoyer</button>
          </form>
        )}
      </main>
    </div>
  );
}
