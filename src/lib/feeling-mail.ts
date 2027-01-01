import "server-only";
import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { APP_URL } from "@/lib/env";
import { sendEmail, escapeHtml } from "@/lib/email";
import { IntervalsClient, type IcuActivity } from "@/lib/intervals";
import { hasImportedFeeling } from "@/lib/coach/context";
import { parisClock } from "@/lib/reminders";

const ymd = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(d);

/** Durée lisible dans un email : « 45 min », « 1 h 05 ». */
function duration(sec?: number) {
  if (!sec) return "";
  const m = Math.round(sec / 60);
  return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : `${m} min`;
}

/** Séances de la veille à faire noter : ni ressenti dans l'app (même « Passer »), ni RPE et énergie déjà saisis sur la montre. */
export function sessionsToRate(acts: IcuActivity[], answered: Set<string>, yesterday: string) {
  return acts
    .filter((a) => a.start_date_local.slice(0, 10) === yesterday && !answered.has(String(a.id)) && !hasImportedFeeling(a))
    .sort((a, b) => b.start_date_local.localeCompare(a.start_date_local));
}

export function feelingContent(a: IcuActivity, count: number) {
  const name = a.name ?? a.type;
  const d = duration(a.moving_time);
  const others = count > 1 ? ` (et ${count - 1} autre${count > 2 ? "s" : ""})` : "";
  return {
    subject: "Comment s'est passée ta séance d'hier ?",
    line: `Ta séance « ${name} »${d ? ` de ${d}` : ""}${others} est bien arrivée. Dis-moi en deux clics ton effort et ton niveau d'énergie : je m'en sers pour ajuster la suite de ton programme.`,
    cta: "Noter ma séance",
    path: "/app#ressenti",
  };
}

function feelingMail(to: string, firstName: string | null, a: IcuActivity, count: number) {
  const hello = firstName ? `Salut ${firstName},` : "Salut,";
  const c = feelingContent(a, count);
  const url = `${APP_URL}${c.path}`;
  const text = `${hello}

${c.line}

${url}

Ton coach GritGrove

Tu peux désactiver ces emails dans tes réglages : ${APP_URL}/app/reglages`;
  const html = `<div style="font-family:Inter,Arial,sans-serif;color:#2A1A14;max-width:480px;margin:auto;padding:24px;background:#FFF8F1">
<p style="text-align:center"><img src="${APP_URL}/icon-192.png" width="64" height="64" alt="" style="border-radius:50%;background:#FDECDA"></p>
<p>${escapeHtml(hello)}</p>
<p>${escapeHtml(c.line)}</p>
<p style="text-align:center;margin:28px 0"><a href="${escapeHtml(url)}" style="background:#C65E33;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:600">${escapeHtml(c.cta)}</a></p>
<p style="color:#2A1A14aa">Ton coach GritGrove</p>
<p style="font-size:12px;color:#2A1A1488">Tu reçois cet email le matin qui suit une séance arrivée de ta montre, seulement si tu ne l'as pas encore notée. <a href="${APP_URL}/app/reglages" style="color:#8C2E13">Désactiver ces emails</a></p>
</div>`;
  return { to, subject: c.subject, text, html };
}

/**
 * Email du lendemain, 9 h (heure de Paris) : pour les comptes reliés à intervals.icu dont une séance de la veille
 * n'a pas encore de ressenti. Les comptes sans montre notent leur séance dans l'app au moment où ils la cochent.
 * Sans `force`, ne fait rien en dehors de 9 h à Paris (tâche lancée à 7 h et 8 h UTC pour l'heure d'été et d'hiver).
 */
export async function sendFeelingMails({ now = new Date(), force = false } = {}) {
  if (!force && parisClock(now).hour !== 9) return { skipped: true as const, sent: 0 };
  const yesterday = ymd(new Date(now.getTime() - 24 * 3600 * 1000));

  const rows = await db
    .select({ id: schema.users.id, email: schema.users.email, firstName: schema.profiles.firstName })
    .from(schema.users)
    .innerJoin(schema.profiles, eq(schema.profiles.userId, schema.users.id))
    .innerJoin(schema.intervalsConnections, eq(schema.intervalsConnections.userId, schema.users.id))
    .where(and(eq(schema.users.remindersEnabled, true), isNotNull(schema.profiles.onboardedAt), eq(schema.intervalsConnections.status, "ok")));

  let sent = 0;
  for (const u of rows) {
    try {
      const icu = await IntervalsClient.forUser(u.id);
      if (!icu) continue;
      const acts = await icu.activities(yesterday, yesterday);
      if (!acts.length) continue;
      const answered = new Set((await db.select({ id: schema.sessionFeedback.activityId }).from(schema.sessionFeedback)
        .where(and(eq(schema.sessionFeedback.userId, u.id), inArray(schema.sessionFeedback.activityId, acts.map((a) => String(a.id)))))).map((r) => r.id));
      const todo = sessionsToRate(acts, answered, yesterday);
      if (!todo.length) continue;
      await sendEmail(feelingMail(u.email, u.firstName, todo[0], todo.length));
      sent++;
    } catch (e) {
      console.error("[ressenti] échec pour un compte", e instanceof Error ? e.message : e);
    }
  }
  return { skipped: false as const, sent, candidates: rows.length };
}
