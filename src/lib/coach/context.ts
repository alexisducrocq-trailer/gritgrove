import "server-only";
import { and, eq, gte } from "drizzle-orm";
import { db, schema } from "@/db";
import type { IntervalsClient, IcuActivity, IcuWellness, IcuEvent, IcuAthlete } from "../intervals";
import { EXTERNAL_PREFIX } from "../intervals";
import { zoneTestsText } from "../zone-tests";
import { localPlanText } from "../local-plan";
import { SWIM_RULES, goalDistanceText, swims } from "../triathlon";

type Profile = typeof schema.profiles.$inferSelect;

export function todayParis(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86400_000);
  return d.toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }); // YYYY-MM-DD
}

function fmtDuration(sec?: number) {
  if (!sec) return "";
  const h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60);
  return h ? `${h}h${String(m).padStart(2, "0")}` : `${m}min`;
}

/** Échelle « feel » d'intervals.icu et de l'app : 1 très fort ... 5 très faible. */
const FEEL_TEXT = ["", "très fort", "fort", "moyen", "faible", "très faible"];

/** La séance porte déjà un ressenti (RPE et niveau d'énergie) venu de la montre ou de intervals.icu. */
export function hasImportedFeeling(a: IcuActivity) {
  return Boolean(a.icu_rpe) && typeof a.feel === "number" && a.feel > 0;
}

export function activityLine(a: IcuActivity): string {
  const parts = [
    a.start_date_local.slice(0, 10), a.type, a.name ? `"${a.name}"` : "",
    fmtDuration(a.moving_time),
    a.distance ? `${(a.distance / 1000).toFixed(1)}km` : "",
    a.total_elevation_gain ? `D+${Math.round(a.total_elevation_gain)}m` : "",
    a.icu_training_load ? `charge ${Math.round(a.icu_training_load)}` : "",
    a.average_heartrate ? `FCmoy ${Math.round(a.average_heartrate)}` : "",
    a.icu_weighted_avg_watts ? `NP ${Math.round(a.icu_weighted_avg_watts)}W` : "",
    a.icu_intensity ? `IF ${Math.round(a.icu_intensity)}%` : "",
    a.icu_rpe ? `RPE ${a.icu_rpe}` : "",
    typeof a.feel === "number" && FEEL_TEXT[a.feel] ? `énergie ${FEEL_TEXT[a.feel]}` : "",
    `id ${a.id}`,
  ];
  return parts.filter(Boolean).join(" | ");
}

export function wellnessLine(w: IcuWellness): string {
  const tsb = w.ctl != null && w.atl != null ? Math.round(w.ctl - w.atl) : null;
  return [
    w.id,
    w.ctl != null ? `CTL ${Math.round(w.ctl)}` : "",
    w.atl != null ? `ATL ${Math.round(w.atl)}` : "",
    tsb != null ? `forme ${tsb}` : "",
    w.restingHR ? `FCrepos ${w.restingHR}` : "",
    w.hrv ? `HRV ${Math.round(w.hrv)}` : "",
    w.sleepSecs ? `sommeil ${fmtDuration(w.sleepSecs)}` : "",
    w.fatigue ? `fatigue ${w.fatigue}/4` : "",
    w.soreness ? `courbatures ${w.soreness}/4` : "",
  ].filter(Boolean).join(" | ");
}

export function eventLine(e: IcuEvent): string {
  const mine = e.external_id?.startsWith(EXTERNAL_PREFIX) ? `GritGrove external_id=${e.external_id}` : "créée par l'athlète";
  return [
    e.start_date_local.slice(0, 10), e.category, e.type ?? "", e.name ? `"${e.name}"` : "",
    fmtDuration(e.moving_time), `event_id ${e.id}`, mine,
  ].filter(Boolean).join(" | ");
}

const DAY_LABELS: Record<string, string> = { lun: "lundi", mar: "mardi", mer: "mercredi", jeu: "jeudi", ven: "vendredi", sam: "samedi", dim: "dimanche" };

export function profileText(p: Profile | undefined): string {
  if (!p) return "Profil non renseigné.";
  const lines: string[] = [];
  if (p.firstName) lines.push(`Prénom : ${p.firstName}`);
  lines.push(`Sport principal : ${p.sport === "marche" ? "marche ou marche nordique" : p.sport}${p.sportDetail ? ` (${p.sportDetail})` : ""}`);
  if (p.goalName) {
    const days = p.goalDate ? Math.round((Date.parse(p.goalDate) - Date.parse(todayParis())) / 86400_000) : null;
    const format = [goalDistanceText(p), p.goalElevationM ? `${p.goalElevationM} m D+` : ""].filter(Boolean).join(", ");
    lines.push(`Objectif : ${p.goalName}${format ? ` (${format})` : ""}${p.goalDate ? ` le ${p.goalDate} (dans ${days} jours, soit ${Math.floor((days ?? 0) / 7)} semaines)` : ""}${p.goalTarget ? `, visée : ${p.goalTarget}` : ""}`);
  } else lines.push(`Objectif : pas de course fixée, progression générale.${p.goalTarget ? ` Ce que l'athlète veut en retirer : ${p.goalTarget}` : ""}`);
  if (p.experience) lines.push(`Niveau déclaré : ${({ debutant: "débutant en sport d'endurance", premier_marathon: "pratique régulière sans plan structuré", confirme: "confirmé, habitué des compétitions et des plans" } as Record<string, string>)[p.experience] ?? p.experience}`);
  if (p.weeklyVolume) lines.push(`Volume actuel déclaré : ${p.weeklyVolume}`);
  if (p.availability) {
    const days = Object.entries(p.availability.days ?? {})
      .map(([d, m]) => `${DAY_LABELS[d] ?? d} ${m ? `${m} min` : "repos"}`).join(", ");
    lines.push(`Disponibilités : ${days}`);
    if (p.availability.longDay) lines.push(`Sortie longue de préférence le ${DAY_LABELS[p.availability.longDay] ?? p.availability.longDay}`);
    if (p.availability.notes) lines.push(`Contraintes horaires : ${p.availability.notes}`);
  }
  if (p.equipment) {
    const e = p.equipment;
    lines.push(`Matériel et terrain : ${e.watch === "montre" ? "montre GPS" : e.watch === "telephone" ? "téléphone seulement" : "n'enregistre pas encore ses séances (il a sans doute un téléphone : ne dis pas qu'il n'en a pas)"}, home trainer ${e.homeTrainer ? "oui" : "non"}, tapis ${e.treadmill ? "oui" : "non"}, dénivelé accessible ${e.hills.replace("_", " ")}, circuit fermé ${e.closedCircuit ? "oui" : "non"}`);
    if (e.clubSessions) lines.push(`Séances régulières déjà prévues (club, seul ou entre amis) : ${e.clubSessions}`);
  }
  if (p.coachNotes) lines.push(`Notes durables du coach :\n${p.coachNotes}`);
  return lines.join("\n");
}

type SportSetting = { types?: string[]; lthr?: number | null; max_hr?: number | null; ftp?: number | null; threshold_pace?: number | null; hr_zones?: number[] | null };

function paceText(mps: number) {
  const secPerKm = 1000 / mps;
  return `${Math.floor(secPerKm / 60)}:${String(Math.round(secPerKm % 60)).padStart(2, "0")}/km`;
}

/** Seuils déclarés dans intervals.icu : c'est d'eux que dépendent les zones affichées sur la montre. */
export function thresholdsText(athlete: IcuAthlete | null): string {
  if (!athlete) return "Seuils non lus (intervals.icu n'a pas répondu) : ne conclus pas qu'ils manquent.";
  const settings = (athlete?.sportSettings ?? []) as SportSetting[];
  const lines = settings.map((st) => {
    const parts = [
      st.lthr ? `FC seuil ${st.lthr}` : "", st.max_hr ? `FC max ${st.max_hr}` : "",
      st.threshold_pace ? `allure seuil ${paceText(st.threshold_pace)}` : "", st.ftp ? `FTP ${st.ftp} W` : "",
      st.hr_zones?.length ? `zones FC ${st.hr_zones.join("/")}` : "",
    ].filter(Boolean);
    return parts.length ? `${(st.types ?? []).join(", ") || "Sport"} : ${parts.join(", ")}` : "";
  }).filter(Boolean);
  return lines.length ? lines.join("\n") : "Aucun seuil renseigné : les zones de la montre seront approximatives.";
}

/** Contexte du jour envoyé au coach, résumé pour limiter tokens et données transmises. */
export async function buildContext(profile: Profile | undefined, icu: IntervalsClient | null): Promise<string> {
  const today = todayParis();
  const weekday = new Date().toLocaleDateString("fr-FR", { weekday: "long", timeZone: "Europe/Paris" });
  const out = [`Date du jour : ${weekday} ${today} (heure de Paris).`, "", "PROFIL", profileText(profile)];
  if (profile) out.push("", "TESTS DE ZONES (GritGrove)", await zoneTestsText(profile.userId));
  if (swims(profile?.sport)) out.push("", "RÈGLES PROPRES AU TRIATHLON ET À LA NATATION", SWIM_RULES);

  if (!icu) {
    const noWatch = profile?.equipment?.watch && profile.equipment.watch !== "montre";
    out.push("", "INTERVALS.ICU PAS RELIÉ", `Tu n'as pas d'historique automatique. Appuie-toi sur le profil déclaré (niveau, volume hebdomadaire, disponibilités, séances régulières) et sur les séances cochées ci-dessous, et reste prudent : une première semaine plutôt en dessous du volume annoncé. Tu proposes la semaine normalement avec propose_plan. ${noWatch
      ? "L'athlète n'a pas de montre : il peut valider sans rien relier, ses séances restent dans GritGrove et il les coche quand elles sont faites. Ne lui demande pas de créer de compte intervals.icu ; tu peux juste dire qu'il pourra relier une montre plus tard s'il en a une."
      : "Au moment de valider, l'app lui propose de relier sa montre ou de garder les séances dans GritGrove : ne lui demande pas de relier avant, dis-le seulement en une phrase quand tu proposes."} Pour modifier une séance validée, reprends son external_id.`);
    if (profile) out.push("", "SÉANCES VALIDÉES DANS GRITGROVE (6 dernières semaines et 2 à venir)", await localPlanText(profile.userId, todayParis(-42), todayParis(14)));
    return out.join("\n");
  }
  const [athlete, acts, well, evs] = await Promise.all([
    icu.athlete().catch(() => null),
    icu.activities(todayParis(-42), today).catch(() => [] as IcuActivity[]),
    icu.wellness(todayParis(-14), today).catch(() => [] as IcuWellness[]),
    icu.events(today, todayParis(21)).catch(() => [] as IcuEvent[]),
  ]);

  // Synthèse hebdomadaire sur 6 semaines
  const weeks = new Map<string, { n: number; sec: number; load: number; km: number }>();
  for (const a of acts) {
    const d = new Date(a.start_date_local.slice(0, 10));
    const monday = new Date(d); monday.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    const k = monday.toISOString().slice(0, 10);
    const w = weeks.get(k) ?? { n: 0, sec: 0, load: 0, km: 0 };
    w.n++; w.sec += a.moving_time ?? 0; w.load += a.icu_training_load ?? 0; w.km += (a.distance ?? 0) / 1000;
    weeks.set(k, w);
  }
  out.push("", "HISTORIQUE PAR SEMAINE (6 dernières semaines, semaine commençant le)");
  if (weeks.size === 0) out.push("Aucune activité enregistrée : athlète débutant ou données pas encore synchronisées.");
  for (const [k, w] of [...weeks.entries()].sort()) {
    out.push(`${k} : ${w.n} séances, ${fmtDuration(w.sec)}, ${w.km.toFixed(0)} km, charge ${Math.round(w.load)}`);
  }
  const recent = acts.filter((a) => a.start_date_local.slice(0, 10) >= todayParis(-14));
  const fb = profile ? await db.select().from(schema.sessionFeedback)
    .where(and(eq(schema.sessionFeedback.userId, profile.userId), gte(schema.sessionFeedback.activityDate, todayParis(-14)), eq(schema.sessionFeedback.skipped, false))) : [];
  const fbById = new Map(fb.map((f) => [f.activityId, [f.rpe ? `ressenti effort ${f.rpe}/10` : "", f.feel ? `énergie ${FEEL_TEXT[f.feel]}` : ""].filter(Boolean).join(", ")]));
  out.push("", "ACTIVITÉS DES 14 DERNIERS JOURS", ...(recent.length ? recent.map((a) => {
    const f = fbById.get(String(a.id));
    return f ? `${activityLine(a)} | ${f}` : activityLine(a);
  }) : ["Aucune."]));
  out.push("", "SEUILS ET ZONES DANS INTERVALS.ICU", thresholdsText(athlete));
  out.push("", "FORME ET SANTÉ (14 derniers jours)", ...(well.length ? well.map(wellnessLine) : ["Pas de données wellness."]));
  out.push("", "CALENDRIER DES 21 PROCHAINS JOURS", ...(evs.length ? evs.map(eventLine) : ["Rien de planifié."]));
  return out.join("\n");
}
