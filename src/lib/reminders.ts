import "server-only";
import { and, asc, eq, gte, isNotNull, lt, lte, or, isNull, sql } from "drizzle-orm";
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
      const situation = await reminderSituation(u.id, now);
      await sendEmail(reminderMail(u.email, u.firstName, situation));
      await db.update(schema.users).set({ lastReminderAt: now }).where(eq(schema.users.id, u.id));
      sent++;
    } catch (e) {
      console.error("[rappel] échec pour un compte", e instanceof Error ? e.message : e);
    }
  }
  return { skipped: false as const, sent, candidates: rows.length };
}

/** Ce qui attend l'athlète, par ordre de priorité. Seulement des requêtes en base, aucun appel au coach IA. */
export type ReminderSituation =
  | { kind: "proposition"; sessions: number }
  | { kind: "test"; date: string; sport: string }
  | { kind: "seances"; done: number; planned: number }
  | { kind: "general" };

const ymd = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(d);

export async function reminderSituation(userId: string, now = new Date()): Promise<ReminderSituation> {
  const [draft] = await db.select({ workouts: schema.planProposals.workouts }).from(schema.planProposals)
    .where(and(eq(schema.planProposals.userId, userId), eq(schema.planProposals.status, "draft"))).limit(1);
  if (draft?.workouts.length) return { kind: "proposition", sessions: draft.workouts.length };

  const today = ymd(now);
  const in7 = ymd(new Date(now.getTime() + WEEK_MS));
  const [test] = await db.select({ date: schema.zoneTests.plannedDate, sport: schema.zoneTests.sport }).from(schema.zoneTests)
    .where(and(eq(schema.zoneTests.userId, userId), eq(schema.zoneTests.status, "planned"), gte(schema.zoneTests.plannedDate, today), lte(schema.zoneTests.plannedDate, in7)))
    .orderBy(asc(schema.zoneTests.plannedDate)).limit(1);
  if (test?.date) return { kind: "test", date: test.date, sport: test.sport };

  // Semaine en cours, du lundi à aujourd'hui (heure de Paris).
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  const monday = d.toISOString().slice(0, 10);
  const local = await db.select({ doneAt: schema.localWorkouts.doneAt }).from(schema.localWorkouts)
    .where(and(eq(schema.localWorkouts.userId, userId), gte(schema.localWorkouts.date, monday), lte(schema.localWorkouts.date, today)));
  const localDone = local.filter((w) => w.doneAt).length;
  if (localDone) return { kind: "seances", done: localDone, planned: local.length };
  // Avec une montre, les séances restent dans intervals.icu : on compte les ressentis notés dans l'app.
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.sessionFeedback)
    .where(and(eq(schema.sessionFeedback.userId, userId), eq(schema.sessionFeedback.skipped, false), gte(schema.sessionFeedback.activityDate, monday)));
  if (n) return { kind: "seances", done: n, planned: 0 };
  return { kind: "general" };
}

const s = (n: number) => (n > 1 ? "s" : "");

/** Objet, phrase et bouton de l'email selon la situation. */
export function reminderContent(situation: ReminderSituation): { subject: string; line: string; cta: string; path: string } {
  switch (situation.kind) {
    case "proposition":
      return {
        subject: "Ta semaine prochaine est prête, deux minutes pour la valider",
        line: `Je t'ai préparé ${situation.sessions} séance${s(situation.sessions)} pour la suite. Jette un œil avant le week-end : tu valides, ou tu me dis ce qu'il faut changer.`,
        cta: "Voir ma proposition", path: "/app#proposition",
      };
    case "test": {
      const day = new Date(`${situation.date}T12:00:00Z`).toLocaleDateString("fr-FR", { weekday: "long", timeZone: "UTC" });
      return {
        subject: `Ton test de zones arrive ${day}, voici comment t'y préparer`,
        line: `Ton test de zones est prévu ${day}. Quelques conseils simples pour l'aborder reposé et en tirer des zones justes : tout est sur ta page Mes zones.`,
        cta: "Me préparer au test", path: `/app/zones?sport=${situation.sport}`,
      };
    }
    case "seances":
      return situation.planned
        ? {
          subject: `${situation.done} séance${s(situation.done)} sur ${situation.planned} faite${s(situation.done)}, on prépare la suite ?`,
          line: `Tu as fait ${situation.done} séance${s(situation.done)} sur ${situation.planned} cette semaine. Passe me dire comment ça s'est passé, et je te prépare la suite.`,
          cta: "Préparer la suite", path: "/app",
        }
        : {
          subject: `${situation.done} séance${s(situation.done)} cette semaine, on prépare la suite ?`,
          line: `Tu as fait ${situation.done} séance${s(situation.done)} cette semaine. Passe me dire comment ça s'est passé, et je te prépare la suite.`,
          cta: "Préparer la suite", path: "/app",
        };
    default:
      return {
        subject: "On fait le point sur ta semaine ?",
        line: "Je n'ai pas eu de nouvelles de toi cette semaine. Passe me voir avant le week-end : on regarde ensemble comment s'est passée ta semaine et je te prépare la suite.",
        cta: "Voir mon programme", path: "/app",
      };
  }
}

function reminderMail(to: string, firstName: string | null, situation: ReminderSituation) {
  const hello = firstName ? `Salut ${firstName},` : "Salut,";
  const c = reminderContent(situation);
  const url = `${APP_URL}${c.path}`;
  const text = `${hello}

${c.line}

${url}

Ton coach GritGrove

Tu peux désactiver ce rappel dans tes réglages : ${APP_URL}/app/reglages`;
  const html = `<div style="font-family:Inter,Arial,sans-serif;color:#2A1A14;max-width:480px;margin:auto;padding:24px;background:#FFF8F1">
<p style="text-align:center"><img src="${APP_URL}/icon-192.png" width="64" height="64" alt="" style="border-radius:50%;background:#FDECDA"></p>
<p>${escapeHtml(hello)}</p>
<p>${escapeHtml(c.line)}</p>
<p style="text-align:center;margin:28px 0"><a href="${escapeHtml(url)}" style="background:#C65E33;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:600">${escapeHtml(c.cta)}</a></p>
<p style="color:#2A1A14aa">Ton coach GritGrove</p>
<p style="font-size:12px;color:#2A1A1488">Tu reçois cet email au plus une fois par semaine, seulement si tu n'es pas passé dans l'app. <a href="${APP_URL}/app/reglages" style="color:#8C2E13">Désactiver le rappel</a></p>
</div>`;
  return { to, subject: c.subject, text, html };
}
