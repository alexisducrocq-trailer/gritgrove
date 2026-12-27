import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { EXTERNAL_PREFIX, IntervalsAuthError, IntervalsClient, type IcuActivity, type IcuEvent, type IcuWellness } from "@/lib/intervals";
import { todayParis } from "@/lib/coach/context";
import { localPlan } from "@/lib/local-plan";
import { readableSession } from "@/lib/session-text";

/** Données d'entraînement partagées par les onglets Accueil et Plan. */
export type Day = { date: string; planned: IcuEvent[]; done: IcuActivity[] };

export function mondayOf(dateStr: string) {
  const d = new Date(`${dateStr}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}
export function addDays(dateStr: string, n: number) {
  const d = new Date(`${dateStr}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function fmtMin(sec?: number) {
  if (!sec) return "";
  const m = Math.round(sec / 60);
  return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : `${m} min`;
}
export function dayLabel(dateStr: string) {
  return new Date(`${dateStr}T12:00:00Z`).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

export const isSession = (e: IcuEvent) => e.category === "WORKOUT" || e.category.startsWith("RACE");

/** Consigne affichée : seules les séances écrites par GritGrove sont mises en forme, pas les textes de l'athlète. */
export function sessionText(e: IcuEvent) {
  const mine = e.external_id?.startsWith(EXTERNAL_PREFIX);
  return mine ? readableSession(e.description ?? "", e.type, e.moving_time ? e.moving_time / 60 : undefined) : e.description;
}

export async function loadTraining(userId: string) {
  const today = todayParis();
  const start = mondayOf(today);
  const end = addDays(start, 13);
  const histStart = addDays(start, -35); // 5 semaines passées pour la barre de régularité
  const icu = await IntervalsClient.forUser(userId);
  const [conn] = await db.select().from(schema.intervalsConnections).where(eq(schema.intervalsConnections.userId, userId));

  let events: IcuEvent[] = [], acts: IcuActivity[] = [], well: IcuWellness[] = [];
  let icuError: string | null = null;
  let local = false;
  if (!icu && !conn) {
    // Pas d'intervals.icu : on affiche le plan gardé dans GritGrove.
    const lp = await localPlan(userId, histStart, end);
    events = lp.events; acts = lp.acts; local = true;
  } else if (icu) {
    try {
      [events, acts, well] = await Promise.all([
        icu.events(histStart, end),
        icu.activities(histStart, today),
        icu.wellness(addDays(today, -7), today),
      ]);
    } catch (e) {
      icuError = e instanceof IntervalsAuthError ? "expired" : "down";
    }
  }

  const days: Day[] = Array.from({ length: 14 }, (_, i) => {
    const date = addDays(start, i);
    return {
      date,
      planned: events.filter((e) => e.start_date_local.startsWith(date)),
      done: acts.filter((a) => a.start_date_local.startsWith(date)),
    };
  });
  const latest = [...well].reverse().find((w) => w.ctl != null);

  // Régularité : part du temps prévu réellement fait, semaine par semaine
  const regularity = Array.from({ length: 6 }, (_, i) => {
    const ws = addDays(histStart, i * 7), we = addDays(ws, 6);
    const inWeek = (d: string) => d.slice(0, 10) >= ws && d.slice(0, 10) <= we;
    const planned = events.filter((e) => e.category === "WORKOUT" && inWeek(e.start_date_local));
    const plannedSec = planned.reduce((a, e) => a + (e.moving_time ?? 0), 0);
    const doneSec = acts.filter((a) => inWeek(a.start_date_local)).reduce((a, x) => a + (x.moving_time ?? 0), 0);
    const pairedCount = planned.filter((e) => e.paired_activity_id).length;
    return { ws, current: i === 5, plannedSec, doneSec, plannedCount: planned.length, pairedCount, ratio: plannedSec ? Math.min(1, doneSec / plannedSec) : null };
  });
  const showRegularity = regularity.some((w) => w.plannedSec || w.doneSec);

  const pastWithPlan = regularity.filter((w) => !w.current && w.ratio != null);
  const regularityPct = pastWithPlan.length ? Math.round((pastWithPlan.reduce((a, w) => a + (w.ratio ?? 0), 0) / pastWithPlan.length) * 100) : null;
  /** Vrai quand on a de quoi afficher un plan (intervals.icu qui répond, ou plan local). */
  const hasPlan = Boolean(icu && !icuError) || local;
  return { today, start, icu, conn, local, hasPlan, events, acts, well, icuError, days, latest, regularity, showRegularity, pastWithPlan, regularityPct };
}

/**
 * Au moins une séance faite ou cochée sur les 6 dernières semaines (sert à choisir les suggestions du coach).
 * En cas de doute (intervals.icu ne répond pas), on répond oui.
 */
export async function hasDoneSessions(userId: string, icu: IntervalsClient | null) {
  const today = todayParis();
  if (!icu) return (await localPlan(userId, addDays(today, -42), today)).acts.length > 0;
  try {
    return (await icu.activities(addDays(today, -42), today)).length > 0;
  } catch {
    return true;
  }
}

/** Vrai si la date est plus récente que `ms` millisecondes. */
export function isRecent(d: Date, ms: number) {
  return Date.now() - d.getTime() < ms;
}
