import "server-only";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { DEMO_EMAIL } from "./agents";
import { EXTERNAL_PREFIX, IntervalsClient, type IcuEvent } from "./intervals";
import { checkPower, cleanSessionText } from "./session-targets";

const DAYS_AHEAD = 180;
// Pas d'import de coach/context, qui importe déjà local-plan.
const parisDate = (offsetDays = 0) => new Date(Date.now() + offsetDays * 86400_000).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });

/**
 * Envoie les séances, puis les relit pour vérifier que les watts retenus sont ceux prescrits.
 * Renvoie le nom des séances qui diffèrent. Une relecture impossible n'annule pas l'envoi.
 */
export async function sendAndCheck(icu: IntervalsClient, events: Partial<IcuEvent>[]): Promise<string[]> {
  await icu.upsertEvents(events);
  try {
    const dates = events.map((e) => e.start_date_local!.slice(0, 10)).sort();
    const back = new Map((await icu.resolvedEvents(dates[0], dates[dates.length - 1])).map((e) => [e.external_id, e]));
    const wrong: string[] = [];
    for (const e of events) {
      const got = back.get(e.external_id);
      const result = got ? checkPower(e.type ?? "", e.description ?? "", got) : "unknown";
      if (result === "mismatch") wrong.push(e.name ?? "séance");
      if (result !== "ok") console.error(`[cibles] séance ${e.external_id} : ${result === "mismatch" ? "watts différents de la prescription" : "relecture incomplète"}`);
    }
    return wrong;
  } catch (e) {
    console.error("[cibles] relecture impossible", e instanceof Error ? e.message : e);
    return [];
  }
}

export type PlannedIssue = { email: string; date: string; name: string; steps: string[]; fixable: boolean };

/** Séance écrite par GritGrove, à venir et pas encore réalisée. */
const upcoming = (e: IcuEvent, today: string) => e.category === "WORKOUT" && Boolean(e.external_id?.startsWith(EXTERNAL_PREFIX))
  && !e.paired_activity_id && e.start_date_local.slice(0, 10) >= today;

async function connectedUsers() {
  return db.select({ id: schema.users.id, email: schema.users.email }).from(schema.users)
    .innerJoin(schema.intervalsConnections, eq(schema.intervalsConnections.userId, schema.users.id))
    .where(and(eq(schema.intervalsConnections.status, "ok"), isNull(schema.users.blockedAt), sql`lower(${schema.users.email}) <> ${DEMO_EMAIL}`))
    .orderBy(asc(schema.users.createdAt));
}

async function upcomingSessions(userId: string) {
  const icu = await IntervalsClient.forUser(userId);
  if (!icu) return null;
  const today = parisDate();
  return { icu, events: (await icu.resolvedEvents(today, parisDate(DAYS_AHEAD))).filter((e) => upcoming(e, today)) };
}

/** Séances à venir dont la cible est faussée, et comptes qu'on n'a pas pu lire. Ne modifie rien. */
export async function plannedIssues(): Promise<{ issues: PlannedIssue[]; unread: string[] }> {
  const issues: PlannedIssue[] = [];
  const unread: string[] = [];
  for (const u of await connectedUsers()) {
    try {
      for (const e of (await upcomingSessions(u.id))?.events ?? []) {
        const text = e.description ?? "";
        const clean = cleanSessionText(text);
        const fixable = clean !== text;
        if (!fixable && checkPower(e.type ?? "", text, e) !== "mismatch") continue;
        const kept = new Set(clean.split("\n"));
        issues.push({
          email: u.email, date: e.start_date_local.slice(0, 10), name: e.name ?? "Séance", fixable,
          steps: text.split("\n").filter((l) => /^\s*-/.test(l) && (!fixable || !kept.has(l))),
        });
      }
    } catch (e) {
      unread.push(u.email);
      console.error("[cibles] calendrier illisible pour un compte", e instanceof Error ? e.message : e);
    }
  }
  return { issues, unread };
}

/** Réécrit le texte des séances à venir concernées. Seul le texte change : date, sport, nom et durée sont renvoyés tels quels. */
export async function fixPlannedSessions() {
  let fixed = 0;
  let failed = 0;
  for (const u of await connectedUsers()) {
    try {
      const s = await upcomingSessions(u.id);
      for (const e of s?.events ?? []) {
        const description = cleanSessionText(e.description ?? "");
        if (description === (e.description ?? "")) continue;
        try {
          await s!.icu.updateEvent(e.id, {
            category: e.category, start_date_local: e.start_date_local, type: e.type, name: e.name,
            moving_time: e.moving_time, external_id: e.external_id, description,
          });
          fixed++;
        } catch (err) {
          failed++;
          console.error(`[cibles] séance ${e.external_id} non corrigée`, err instanceof Error ? err.message : err);
        }
      }
    } catch (err) {
      failed++;
      console.error("[cibles] calendrier illisible pour un compte", err instanceof Error ? err.message : err);
    }
  }
  return { fixed, failed };
}
