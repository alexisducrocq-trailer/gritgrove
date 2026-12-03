import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { sendEmail, escapeHtml } from "@/lib/email";
import { profileText } from "@/lib/coach/context";
import { AppHeader } from "../nav";

export const metadata = { title: "Échanger avec Alexis" };

async function sendRequest(form: FormData) {
  "use server";
  const user = await requireUser();
  const message = String(form.get("message") ?? "").trim().slice(0, 2000);
  if (message.length < 5) redirect("/app/coach-humain?erreur=1");
  const shareProfile = form.get("share") === "on";
  await db.insert(schema.coachContactRequests).values({ userId: user.id, message });
  const [p] = await db.select().from(schema.profiles).where(eq(schema.profiles.userId, user.id));
  const to = process.env.COACH_CONTACT_EMAIL;
  if (to) {
    const profile = shareProfile ? profileText(p) : "(profil non partagé)";
    await sendEmail({
      to, replyTo: user.email,
      subject: `GritGrove : demande d'échange de ${p?.firstName ?? user.email}`,
      text: `De : ${user.email}\n\n${message}\n\n--- Profil ---\n${profile}`,
      html: `<p>De : ${escapeHtml(user.email)}</p><p>${escapeHtml(message).replace(/\n/g, "<br>")}</p><hr><pre>${escapeHtml(profile)}</pre>`,
    });
  } else {
    console.log("[demande coach humain]", user.email, message);
  }
  redirect("/app/coach-humain?envoye=1");
}

export default async function CoachHumainPage({ searchParams }: PageProps<"/app/coach-humain">) {
  await requireUser();
  const sp = await searchParams;
  return (
    <div className="flex min-h-full flex-col">
      <AppHeader />
      <main className="mx-auto w-full max-w-xl space-y-5 px-4 py-8">
        <h1 className="font-display text-3xl font-bold text-forest">Échanger avec Alexis</h1>
        <p className="text-ink/80">
          Alexis est coureur de trail et cycliste, et a créé GritGrove pour son propre entraînement. Si vous voulez un regard humain sur votre
          préparation, un doute sur votre objectif ou simplement en parler, écrivez-lui ici. Il vous répond par email.
        </p>
        {sp.envoye === "1" ? (
          <div className="card bg-cream">
            <p className="font-semibold text-forest">Message envoyé</p>
            <p className="mt-1 text-sm text-ink/75">Alexis vous répondra directement par email, en général sous quelques jours.</p>
          </div>
        ) : (
          <form action={sendRequest} className="card space-y-4">
            <div>
              <label className="label" htmlFor="message">Votre message</label>
              <textarea id="message" name="message" required minLength={5} className="input min-h-36" placeholder="Ex. Je vise moins de 4 h mais je n'ai jamais dépassé le semi, qu'en pensez-vous ?" />
            </div>
            {sp.erreur === "1" && <p className="text-sm text-rust-dark">Écrivez quelques mots avant d&apos;envoyer.</p>}
            <label className="flex gap-3 text-sm">
              <input type="checkbox" name="share" defaultChecked className="mt-0.5 h-5 w-5 accent-forest" />
              <span>Joindre mon profil (objectif, disponibilités, matériel) pour qu&apos;il ait le contexte.</span>
            </label>
            <button className="btn-primary w-full">Envoyer à Alexis</button>
          </form>
        )}
      </main>
    </div>
  );
}
