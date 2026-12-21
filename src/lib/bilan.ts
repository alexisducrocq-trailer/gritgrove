import type { IcuActivity, IcuEvent, IcuWellness } from "./intervals";

/**
 * Calculs du bilan visuel (/app/bilan) : semaines prévu / fait, condition et sa projection,
 * verdict du coach écrit par des règles (aucun appel IA, donc rien sur le quota).
 * Fonctions pures, testées dans tests/bilan.test.ts.
 */

const day = (s: string) => s.slice(0, 10);
export function addDays(dateStr: string, n: number) {
  const d = new Date(`${dateStr}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function mondayOf(dateStr: string) {
  const d = new Date(`${dateStr}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

export type BilanWeek = {
  ws: string;
  plannedSec: number;
  doneSec: number;
  plannedCount: number;
  doneCount: number;
  /** Part du temps prévu réellement faite, plafonnée à 1. Null sans plan cette semaine-là. */
  ratio: number | null;
  /** Condition (CTL) au dernier jour connu de la semaine. */
  ctl: number | null;
  /** Semaine en cours, ou à venir (alors projection). */
  current: boolean;
  future: boolean;
};

const isWorkout = (e: IcuEvent) => e.category === "WORKOUT" || e.category.startsWith("RACE");

/** `past` semaines terminées, la semaine en cours, puis `ahead` semaines à venir. */
export function buildWeeks(o: {
  today: string; past: number; ahead: number;
  events: IcuEvent[]; acts: IcuActivity[]; ctlByDay: Map<string, number>;
}): BilanWeek[] {
  const monday = mondayOf(o.today);
  return Array.from({ length: o.past + 1 + o.ahead }, (_, i) => {
    const ws = addDays(monday, (i - o.past) * 7), we = addDays(ws, 6);
    const inWeek = (d: string) => day(d) >= ws && day(d) <= we;
    const planned = o.events.filter((e) => isWorkout(e) && inWeek(e.start_date_local));
    const done = o.acts.filter((a) => inWeek(a.start_date_local));
    const plannedSec = planned.reduce((a, e) => a + (e.moving_time ?? 0), 0);
    const doneSec = done.reduce((a, x) => a + (x.moving_time ?? 0), 0);
    let ctl: number | null = null;
    for (let d = we; d >= ws; d = addDays(d, -1)) {
      const v = o.ctlByDay.get(d);
      if (v != null) { ctl = v; break; }
    }
    const future = ws > o.today;
    return {
      ws, plannedSec, doneSec, plannedCount: planned.length, doneCount: done.length,
      ratio: plannedSec && !future ? Math.min(1, doneSec / plannedSec) : null,
      ctl, current: !future && we >= o.today, future,
    };
  });
}

/**
 * Projection de la condition (modèle intervals.icu : moyenne exponentielle sur 42 jours)
 * en supposant que l'athlète fait exactement les séances prévues, et rien d'autre.
 * Renvoie la valeur au dernier jour de chaque jour simulé.
 */
export function projectCtl(start: { date: string; ctl: number }, plannedLoadByDay: Map<string, number>, days: number) {
  const out = new Map<string, number>();
  let ctl = start.ctl;
  for (let i = 1; i <= days; i++) {
    const d = addDays(start.date, i);
    ctl += ((plannedLoadByDay.get(d) ?? 0) - ctl) / 42;
    out.set(d, ctl);
  }
  return out;
}

export type Freshness = { label: string; tone: "good" | "neutral" | "warn" };
/** Fraîcheur = condition moins fatigue (TSB), traduite en mots simples. */
export function freshness(w: Pick<IcuWellness, "ctl" | "atl"> | undefined): (Freshness & { value: number }) | null {
  if (w?.ctl == null || w.atl == null) return null;
  const v = Math.round(w.ctl - w.atl);
  if (v < -25) return { value: v, label: "Très chargé, récupère", tone: "warn" };
  if (v < -10) return { value: v, label: "En plein travail", tone: "neutral" };
  if (v <= 5) return { value: v, label: "Équilibré", tone: "good" };
  return { value: v, label: "Frais, prêt à charger", tone: "good" };
}

export type Verdict = { title: string; lead: string; points: string[]; ask: string; pct: number | null; planWeeks: number };

/**
 * Verdict du coach par règles simples, au tutoiement, sans sigle.
 * weeks : semaines passées terminées (les plus anciennes d'abord), sans la semaine en cours.
 */
export function verdict(o: {
  pastWeeks: BilanWeek[];
  ctlNow: number | null;
  ctl4wAgo: number | null;
  upcoming: number;
  fresh: ReturnType<typeof freshness>;
}): Verdict {
  const recent = o.pastWeeks.filter((w) => w.ratio != null).slice(-3);
  const pct = recent.length ? Math.round((recent.reduce((a, w) => a + (w.ratio ?? 0), 0) / recent.length) * 100) : null;
  const trend = o.ctlNow != null && o.ctl4wAgo != null ? Math.round(o.ctlNow - o.ctl4wAgo) : null;
  const points: string[] = [];

  if (pct == null) points.push("Pas encore de semaine planifiée terminée : le suivi de ton plan démarrera après ta première semaine validée.");
  else if (pct >= 80) points.push(`Tu as fait ${pct} % du temps prévu sur les ${recent.length} dernières semaines planifiées. C'est la régularité qui fait progresser, et tu l'as.`);
  else if (pct >= 50) points.push(`Tu as fait ${pct} % du temps prévu sur les ${recent.length} dernières semaines planifiées. Une bonne base, mais une partie du plan ne passe pas : dis au coach ce qui coince pour qu'il l'ajuste.`);
  else points.push(`Tu as fait ${pct} % du temps prévu sur les ${recent.length} dernières semaines planifiées. Le plan est sans doute trop chargé pour ton quotidien : mieux vaut un plan plus court que tu tiens.`);

  if (trend != null) {
    if (trend > 1) points.push(`Ta condition monte de ${trend} points en 4 semaines. C'est exactement ce qu'on cherche, à condition de rester autour de 3 points par semaine au plus.`);
    else if (trend < -3) points.push(`Ta condition baisse de ${-trend} points en 4 semaines. Normal après une coupure, une course ou une semaine allégée ; sinon, c'est le signe qu'il faut reprendre un rythme régulier.`);
    else points.push("Ta condition est stable sur 4 semaines.");
  }

  if (o.fresh?.tone === "warn") points.push("Ta fatigue est nettement au-dessus de ta condition. Priorité à la récupération cette semaine : sommeil, séances faciles, pas de rattrapage.");

  if (!o.upcoming) points.push("Aucune séance n'est prévue dans les 14 prochains jours. Demande ta prochaine semaine au coach pour ne pas perdre le fil.");
  else points.push(`${o.upcoming} séance${o.upcoming > 1 ? "s" : ""} prévue${o.upcoming > 1 ? "s" : ""} dans les 14 prochains jours.`);

  let title: string, lead: string, ask: string;
  if (!o.upcoming && pct != null && pct < 50) {
    title = "Le plan ne passe pas, et ton calendrier est vide";
    lead = "Pas de reproche : c'est le plan qu'il faut adapter à ta vie, pas l'inverse. Demande au coach une semaine plus courte.";
    ask = "Mon plan ne passe pas et je n'ai plus de séance prévue. Propose-moi une semaine plus courte que je peux tenir.";
  } else if (!o.upcoming) {
    title = "Ton calendrier est vide pour les deux prochaines semaines";
    lead = "Sans séance prévue, ta condition va redescendre doucement. Une semaine proposée par le coach suffit à repartir.";
    ask = "Je n'ai plus de séance prévue. Propose-moi ma prochaine semaine.";
  } else if (o.fresh?.tone === "warn") {
    title = "Beaucoup de fatigue accumulée, on lève le pied";
    lead = "Ta fatigue récente dépasse nettement ta condition de fond. Quelques jours faciles te feront progresser plus que des séances dures.";
    ask = "Ma fatigue est élevée. Faut-il alléger ma semaine ?";
  } else if (pct != null && pct >= 80 && (trend ?? 0) >= 0) {
    title = "Tu tiens ton plan, et ça se voit";
    lead = "Régularité au rendez-vous et condition qui tient ou progresse. On continue sur cette lancée.";
    ask = "Fais-moi le bilan détaillé de mes dernières semaines et dis-moi ce qu'on vise ensuite.";
  } else if (pct != null && pct < 50) {
    title = "Une bonne partie du plan ne passe pas";
    lead = "C'est un signal, pas un échec : le plan doit coller à tes disponibilités réelles.";
    ask = "Je n'arrive pas à suivre mon plan. Aide-moi à l'ajuster à mon quotidien.";
  } else {
    title = "Une préparation en route";
    lead = "Les bases sont là. Le coach peut t'aider à repérer ce qui marche et ce qui coince.";
    ask = "Fais-moi le bilan détaillé de mes dernières semaines.";
  }
  return { title, lead, points, ask, pct, planWeeks: recent.length };
}
