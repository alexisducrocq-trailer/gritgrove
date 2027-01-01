"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { requireUser, revokeAllSessions } from "@/lib/auth";
import { isAdmin } from "@/lib/admin";
import { sendEmail, escapeHtml } from "@/lib/email";
import { APP_URL } from "@/lib/env";
import { inviteMail, sendIntervalsInvites } from "@/lib/relance-intervals";
import { fixPlannedSessions } from "@/lib/planned-targets";

/** Suspend ou rétablit l'accès d'un compte au coach. */
export async function setBlocked(formData: FormData) {
  const me = await requireUser();
  if (!isAdmin(me.email)) throw new Error("forbidden");
  const userId = String(formData.get("userId") ?? "");
  const block = formData.get("block") === "1";
  if (!userId || userId === me.id) return;
  await db.update(schema.users).set({ blockedAt: block ? new Date() : null }).where(eq(schema.users.id, userId));
  if (block) await revokeAllSessions(userId);
  revalidatePath("/admin");
}

const STATUSES = ["nouveau", "en_cours", "fait", "ecarte"] as const;

async function requireAdmin() {
  const me = await requireUser();
  if (!isAdmin(me.email)) throw new Error("forbidden");
  return me;
}

/** Met à jour le statut et la note interne d'un avis. */
export async function updateTicket(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  const note = String(formData.get("note") ?? "").trim().slice(0, 2000);
  if (!id || !(STATUSES as readonly string[]).includes(status)) return;
  await db.update(schema.betaFeedback)
    .set({ status, adminNote: note || null, updatedAt: new Date() })
    .where(eq(schema.betaFeedback.id, id));
  revalidatePath("/admin/avis");
  revalidatePath("/admin");
}

/** Répond au testeur par email et passe l'avis en « fait » si demandé. */
export async function replyTicket(formData: FormData) {
  const me = await requireAdmin();
  const id = String(formData.get("id") ?? "");
  const reply = String(formData.get("reply") ?? "").trim().slice(0, 4000);
  const close = formData.get("close") === "1";
  if (!id || reply.length < 3) redirect(`/admin/avis?erreur=${id}#avis-${id}`);
  const [row] = await db
    .select({ message: schema.betaFeedback.message, createdAt: schema.betaFeedback.createdAt, email: schema.users.email, firstName: schema.profiles.firstName })
    .from(schema.betaFeedback)
    .innerJoin(schema.users, eq(schema.users.id, schema.betaFeedback.userId))
    .leftJoin(schema.profiles, eq(schema.profiles.userId, schema.betaFeedback.userId))
    .where(eq(schema.betaFeedback.id, id));
  if (!row) return;
  const mail = replyMail(row.firstName, row.message, row.createdAt, reply);
  try {
    await sendEmail({ to: row.email, replyTo: process.env.COACH_CONTACT_EMAIL ?? me.email, ...mail });
  } catch (e) {
    console.error("[avis] réponse non envoyée", e instanceof Error ? e.message : e);
    redirect(`/admin/avis?echec=${id}#avis-${id}`);
  }
  await db.update(schema.betaFeedback)
    .set({ reply, repliedAt: new Date(), updatedAt: new Date(), ...(close ? { status: "fait" } : {}) })
    .where(eq(schema.betaFeedback.id, id));
  revalidatePath("/admin");
  redirect(`/admin/avis?repondu=${id}#avis-${id}`);
}

/** Envoie la relance « relie intervals.icu » à l'administrateur seul, pour relecture. */
export async function testIntervalsInvite() {
  const me = await requireAdmin();
  let ok = true;
  try {
    await sendEmail({ to: me.email, replyTo: process.env.COACH_CONTACT_EMAIL ?? me.email, ...inviteMail() });
  } catch (e) {
    ok = false;
    console.error("[relance intervals] essai non envoyé", e instanceof Error ? e.message : e);
  }
  redirect(`/admin/relance?essai=${ok ? "ok" : "echec"}`);
}

/** Envoie la relance à tous les comptes concernés, un email séparé par personne. */
export async function sendInvites() {
  const me = await requireAdmin();
  const { sent, failed } = await sendIntervalsInvites(process.env.COACH_CONTACT_EMAIL ?? me.email);
  revalidatePath("/admin/relance");
  redirect(`/admin/relance?envoyes=${sent}&echecs=${failed}`);
}

function replyMail(firstName: string | null, original: string, at: Date, reply: string) {
  const hello = firstName ? `Salut ${firstName},` : "Salut,";
  const date = at.toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: "Europe/Paris" });
  const quoted = original.length > 600 ? `${original.slice(0, 600)}...` : original;
  const text = `${hello}

${reply}

Ton message du ${date} :
« ${quoted} »

Alexis, pour GritGrove
${APP_URL}/app`;
  const html = `<div style="font-family:Inter,Arial,sans-serif;color:#2A1A14;max-width:520px;margin:auto;padding:24px;background:#FFF8F1">
<p>${escapeHtml(hello)}</p>
<p>${escapeHtml(reply).replace(/\n/g, "<br>")}</p>
<p style="margin-top:24px;font-size:13px;color:#2A1A14aa">Ton message du ${escapeHtml(date)} :</p>
<blockquote style="margin:6px 0 0;padding:8px 12px;border-left:3px solid #C65E33;color:#2A1A14cc;font-size:13px">${escapeHtml(quoted).replace(/\n/g, "<br>")}</blockquote>
<p style="margin-top:24px">Alexis, pour GritGrove<br><a href="${APP_URL}/app" style="color:#8C2E13">Ouvrir l'app</a></p>
</div>`;
  return { subject: "Réponse à ton avis sur GritGrove", text, html };
}

/** Retire les cibles en trop des séances GritGrove à venir, chez tous les utilisateurs reliés à intervals.icu. */
export async function fixPlannedTargets() {
  const me = await requireUser();
  if (!isAdmin(me.email)) return;
  const { fixed, failed } = await fixPlannedSessions();
  revalidatePath("/admin/cibles");
  redirect(`/admin/cibles?corrigees=${fixed}&echecs=${failed}`);
}
