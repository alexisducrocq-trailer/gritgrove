import "server-only";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { APP_URL } from "@/lib/env";
import { sendEmail, escapeHtml } from "@/lib/email";
import { DEMO_EMAIL } from "@/lib/agents";

/*
 * Relance des inscrits qui n'ont jamais relié intervals.icu, lancée à la main depuis /admin/relance.
 * Un email séparé par personne, et une seule fois par compte (users.intervals_invite_at).
 */

// Noms SQL écrits en clair : Drizzle retire le nom de la table des colonnes d'un select, ce qui fausserait ces sous-requêtes.
const notLinked = sql`not exists (select 1 from intervals_connections c where c.user_id = users.id)`;
// Un profil sans consentement santé : la personne a retiré son accord, on ne lui propose pas de partager ses sorties.
const consentWithdrawn = sql`exists (select 1 from profiles p where p.user_id = users.id) and users.consent_health_at is null`;

/** Comptes à relancer : adresse confirmée, accès ouvert, rappels acceptés, consentement non retiré, pas encore relancés. */
const eligible = and(
  notLinked,
  isNull(schema.users.intervalsInviteAt),
  isNull(schema.users.blockedAt),
  eq(schema.users.emailVerified, true),
  eq(schema.users.remindersEnabled, true),
  sql`not (${consentWithdrawn})`,
  sql`lower(${schema.users.email}) <> ${DEMO_EMAIL}`,
);

export async function inviteRecipients() {
  return db.select({ id: schema.users.id, email: schema.users.email }).from(schema.users)
    .where(eligible).orderBy(asc(schema.users.createdAt));
}

/** Comptes sans intervals.icu qui ne recevront rien, avec la raison (hors compte de démo). */
export async function inviteSkipped() {
  const rows = await db.select({
    email: schema.users.email,
    invitedAt: schema.users.intervalsInviteAt,
    blockedAt: schema.users.blockedAt,
    verified: schema.users.emailVerified,
    reminders: schema.users.remindersEnabled,
    withdrawn: sql<boolean>`(${consentWithdrawn})`,
  }).from(schema.users)
    .where(and(notLinked, sql`lower(${schema.users.email}) <> ${DEMO_EMAIL}`)).orderBy(asc(schema.users.createdAt));
  return rows.flatMap((r) => {
    const reason = r.invitedAt ? "déjà relancé"
      : r.blockedAt ? "compte bloqué"
      : !r.verified ? "adresse jamais confirmée"
      : !r.reminders ? "a désactivé les rappels"
      : r.withdrawn ? "a retiré son accord santé"
      : null;
    return reason ? [{ email: r.email, reason }] : [];
  });
}

const PARAGRAPHS = [
  "Salut,",
  "Merci de faire partie des premiers bêta testeurs de GritGrove : c'est grâce à toi que l'app avance.",
  "Ton coach ne voit pas encore tes sorties. Pour ça, il faut relier intervals.icu, le service gratuit qui fait le lien entre ta montre et GritGrove.",
  "Une fois que c'est fait, les séances que tu valides peuvent arriver sur ta montre ou ton compteur compatible. Ton coach lit aussi tes sorties et s'appuie sur ton niveau réel pour te proposer la semaine suivante. Et rien n'est ajouté à ton calendrier sans ton accord.",
];
const HELP = "Tu n'as pas de montre, ou tu bloques sur une étape ? Réponds à cet email, je t'aiderai.";

export function inviteMail() {
  const login = `${APP_URL}/connexion`;
  const settings = `${APP_URL}/app/reglages`;
  const text = `${PARAGRAPHS.join("\n\n")}

Pour commencer, connecte-toi et laisse-toi guider : ${login}

${HELP}

À bientôt,
Alexis

Tu ne veux plus recevoir de rappels ? Désactive-les dans tes réglages : ${settings}`;
  const p = (s: string) => `<p>${escapeHtml(s)}</p>`;
  const html = `<div style="font-family:Inter,Arial,sans-serif;color:#2A1A14;max-width:520px;margin:auto;padding:24px;background:#FFF8F1">
${PARAGRAPHS.map(p).join("\n")}
<p>Pour commencer, connecte-toi et laisse-toi guider :</p>
<p style="text-align:center;margin:28px 0"><a href="${escapeHtml(login)}" style="background:#C65E33;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:600">Me connecter à GritGrove</a></p>
${p(HELP)}
<p>À bientôt,<br>Alexis</p>
<p style="font-size:12px;color:#2A1A1488">Tu ne veux plus recevoir de rappels ? <a href="${escapeHtml(settings)}" style="color:#8C2E13">Désactive-les dans tes réglages</a>.</p>
</div>`;
  return { subject: "Tes séances GritGrove directement sur ta montre", text, html };
}

/** Envoie la relance à chaque compte concerné. Les réponses arrivent à `replyTo`. */
export async function sendIntervalsInvites(replyTo: string) {
  const mail = inviteMail();
  let sent = 0;
  let failed = 0;
  for (const { id } of await inviteRecipients()) {
    // Réservation avant l'envoi, conditions revérifiées : un double clic ou une connexion entre-temps n'envoie rien de trop.
    const [claimed] = await db.update(schema.users).set({ intervalsInviteAt: new Date() })
      .where(and(eq(schema.users.id, id), eligible)).returning({ email: schema.users.email });
    if (!claimed) continue;
    try {
      await sendEmail({ to: claimed.email, replyTo, ...mail });
      sent++;
    } catch (e) {
      failed++;
      await db.update(schema.users).set({ intervalsInviteAt: null }).where(eq(schema.users.id, id));
      console.error("[relance intervals] échec pour un compte", e instanceof Error ? e.message : e);
    }
  }
  return { sent, failed };
}
