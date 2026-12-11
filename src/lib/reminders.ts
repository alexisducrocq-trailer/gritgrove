import "server-only";
import { and, eq, isNotNull, lt, or, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { APP_URL } from "@/lib/env";
import { sendEmail, escapeHtml } from "@/lib/email";

const WEEK_MS = 7 * 24 * 3600 * 1000;

/** Jour et heure à Paris (0 = dimanche, 5 = vendredi). */
export function parisClock(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", weekday: "short", hour: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const wd = parts.find((p) => p.type === "weekday")?.value ?? "";
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? -1);
  return { weekday: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(wd), hour };
}

/**
 * Rappel du vendredi 16 h : un email aux comptes qui n'ont rien fait dans l'app
 * depuis le vendredi précédent à 16 h. Sans `force`, ne fait rien en dehors du vendredi 16 h (heure de Paris),
 * ce qui permet de lancer la tâche à 14 h et 15 h UTC pour couvrir l'heure d'été et l'heure d'hiver.
 */
export async function sendFridayReminders({ now = new Date(), force = false } = {}) {
  const clock = parisClock(now);
  if (!force && !(clock.weekday === 5 && clock.hour === 16)) return { skipped: true as const, sent: 0 };

  // Fenêtre : depuis le vendredi précédent 16 h (marge de 10 min pour le décalage du cron).
  const since = new Date(now.getTime() - WEEK_MS + 10 * 60 * 1000);
  const rows = await db
    .select({ id: schema.users.id, email: schema.users.email, firstName: schema.profiles.firstName })
    .from(schema.users)
    .innerJoin(schema.profiles, eq(schema.profiles.userId, schema.users.id))
    .where(
      and(
        eq(schema.users.remindersEnabled, true),
        isNotNull(schema.profiles.onboardedAt),
        lt(schema.users.lastActiveAt, since),
        or(isNull(schema.users.lastReminderAt), lt(schema.users.lastReminderAt, sql`now() - interval '6 days'`)),
      ),
    );

  let sent = 0;
  for (const u of rows) {
    try {
      await sendEmail(reminderMail(u.email, u.firstName));
      await db.update(schema.users).set({ lastReminderAt: now }).where(eq(schema.users.id, u.id));
      sent++;
    } catch (e) {
      console.error("[rappel] échec pour un compte", e instanceof Error ? e.message : e);
    }
  }
  return { skipped: false as const, sent, candidates: rows.length };
}

function reminderMail(to: string, firstName: string | null) {
  const hello = firstName ? `Salut ${firstName},` : "Salut,";
  const url = `${APP_URL}/app`;
  const text = `${hello}

Je n'ai pas eu de nouvelles de toi cette semaine. Passe me voir avant le week-end : on regarde ensemble comment s'est passée ta semaine et je te prépare la suite.

${url}

Ton coach GritGrove

Tu peux désactiver ce rappel dans tes réglages : ${APP_URL}/app/reglages`;
  const html = `<div style="font-family:Inter,Arial,sans-serif;color:#2A1A14;max-width:480px;margin:auto;padding:24px;background:#FFF8F1">
<p style="text-align:center"><img src="${APP_URL}/icon-192.png" width="64" height="64" alt="" style="border-radius:50%;background:#FDECDA"></p>
<p>${escapeHtml(hello)}</p>
<p>Je n'ai pas eu de nouvelles de toi cette semaine. Passe me voir avant le week-end : on regarde ensemble comment s'est passée ta semaine et je te prépare la suite.</p>
<p style="text-align:center;margin:28px 0"><a href="${url}" style="background:#C65E33;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:600">Voir mon programme</a></p>
<p style="color:#2A1A14aa">Ton coach GritGrove</p>
<p style="font-size:12px;color:#2A1A1488">Tu reçois cet email au plus une fois par semaine, seulement si tu n'es pas passé dans l'app. <a href="${APP_URL}/app/reglages" style="color:#8C2E13">Désactiver le rappel</a></p>
</div>`;
  return { to, subject: "On fait le point sur ta semaine ?", text, html };
}
