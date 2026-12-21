/**
 * Modèles de zones d'entraînement GritGrove.
 * Course : 5 zones sur la FC seuil et l'allure seuil. Vélo : 7 zones sur la FTP et la FC seuil.
 * Les pourcentages sont des repères standards ; le test de terrain les personnalise.
 */

export type ZoneSport = "course" | "velo";

export type Thresholds = { lthr?: number | null; maxHr?: number | null; thresholdPaceSec?: number | null; ftp?: number | null };

export type ZoneDef = {
  n: number;
  name: string;
  rpe: string;
  feel: string;
  talk: string;
  limit: string;
  examples: string;
  /** Bornes en fraction de la FC seuil (null = pas de borne ou FC non significative). */
  hr: [number | null, number | null] | "na";
  /** Course : [temps au km le plus rapide, le plus lent] en fraction de l'allure seuil. Vélo : fraction de la FTP. */
  ref: [number | null, number | null];
  /** Couleur de fond et de texte de la colonne. */
  bg: string;
  fg: string;
};

export const SV1_AFTER = { course: 2, velo: 2 } as const; // le premier seuil se situe entre la zone 2 et la zone 3
export const SV2_AFTER = { course: 4, velo: 4 } as const; // le second entre la zone 4 et la zone 5

export const ZONES: Record<ZoneSport, ZoneDef[]> = {
  course: [
    { n: 1, name: "Récupération", rpe: "2 à 3", feel: "Respiration calme, aucune gêne musculaire.", talk: "Tu discutes sans effort.", limit: "Plusieurs heures.", examples: "Footing de récupération, échauffement, marche-course.", hr: [null, 0.85], ref: [1.29, null], bg: "#FDECDA", fg: "#1C1410" },
    { n: 2, name: "Endurance fondamentale", rpe: "3 à 4", feel: "Effort facile et régulier, tu pourrais continuer longtemps.", talk: "Tu parles en phrases complètes.", limit: "2 à 3 h et plus.", examples: "Footing, sortie longue. La base de tout le plan.", hr: [0.85, 0.89], ref: [1.14, 1.29], bg: "#F2A16D", fg: "#1C1410" },
    { n: 3, name: "Tempo", rpe: "5 à 6", feel: "Soutenu mais contrôlé, les jambes commencent à travailler.", talk: "Phrases courtes.", limit: "1 h à 2 h 30 selon l'entraînement.", examples: "Allure marathon, blocs tempo dans une sortie longue.", hr: [0.9, 0.94], ref: [1.06, 1.13], bg: "#C65E33", fg: "#FFFFFF" },
    { n: 4, name: "Seuil", rpe: "7 à 8", feel: "Dur mais tenable, il faut rester concentré.", talk: "Quelques mots seulement.", limit: "20 à 60 minutes.", examples: "Allure semi ou 10 km, fractionné long (3 x 10 min).", hr: [0.95, 1.0], ref: [0.99, 1.05], bg: "#8C2E13", fg: "#FFFFFF" },
    { n: 5, name: "VMA", rpe: "9 à 10", feel: "Très dur, souffle court, jambes qui brûlent.", talk: "Impossible de parler.", limit: "3 à 8 minutes.", examples: "Fractionné court (30/30, 400 m), côtes, effort de 3 à 5 km.", hr: [1.0, null], ref: [null, 0.99], bg: "#1C1410", fg: "#FFFFFF" },
  ],
  velo: [
    { n: 1, name: "Récupération active", rpe: "1 à 2", feel: "Pédalage souple, aucune gêne.", talk: "Conversation aisée.", limit: "Plusieurs heures.", examples: "Retour au calme, sortie de récupération.", hr: [null, 0.68], ref: [null, 0.55], bg: "#FDECDA", fg: "#1C1410" },
    { n: 2, name: "Endurance", rpe: "3 à 4", feel: "Effort facile et régulier.", talk: "Tu parles en phrases complètes.", limit: "3 à 5 h et plus.", examples: "Sortie longue, endurance de base.", hr: [0.69, 0.83], ref: [0.56, 0.75], bg: "#F7C29C", fg: "#1C1410" },
    { n: 3, name: "Tempo", rpe: "5 à 6", feel: "Soutenu, il faut appuyer.", talk: "Phrases courtes.", limit: "1 à 3 h.", examples: "Rythme, longues ascensions régulières.", hr: [0.84, 0.94], ref: [0.76, 0.9], bg: "#F2A16D", fg: "#1C1410" },
    { n: 4, name: "Seuil", rpe: "7", feel: "Dur mais tenable, concentration nécessaire.", talk: "Quelques mots.", limit: "20 à 60 minutes.", examples: "Montée de col, contre-la-montre, 2 x 20 min.", hr: [0.95, 1.05], ref: [0.91, 1.05], bg: "#C65E33", fg: "#FFFFFF" },
    { n: 5, name: "PMA", rpe: "8 à 9", feel: "Très dur, respiration rapide.", talk: "Impossible de parler.", limit: "3 à 8 minutes.", examples: "Intervalles de 3 à 5 min, bosses enchaînées.", hr: [1.06, null], ref: [1.06, 1.2], bg: "#A9481F", fg: "#FFFFFF" },
    { n: 6, name: "Anaérobie", rpe: "9 à 10", feel: "Brûlure musculaire forte, essoufflement.", talk: "Impossible de parler.", limit: "30 secondes à 2 minutes.", examples: "Relances, efforts de puncheur.", hr: "na", ref: [1.21, 1.5], bg: "#8C2E13", fg: "#FFFFFF" },
    { n: 7, name: "Neuromusculaire", rpe: "Maximal", feel: "Explosif, très court.", talk: "Impossible de parler.", limit: "Moins de 15 secondes.", examples: "Sprints, démarrages.", hr: "na", ref: [1.5, null], bg: "#1C1410", fg: "#FFFFFF" },
  ],
};

export const SPORT_TITLE: Record<ZoneSport, string> = { course: "Course à pied", velo: "Vélo" };

export function paceText(sec: number) {
  const s = Math.round(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}/km`;
}

/** « 4:45 » ou « 4'45 » en secondes par km. */
export function parsePace(v: string): number | null {
  const m = v.trim().match(/^(\d{1,2})\s*[:'h]\s*(\d{1,2})/);
  if (!m) return null;
  const sec = Number(m[1]) * 60 + Number(m[2]);
  return sec >= 120 && sec <= 900 ? sec : null;
}

function pct(a: number | null, b: number | null, unit = "%") {
  const f = (x: number) => Math.round(x * 100);
  if (a == null && b != null) return `< ${f(b)} ${unit}`;
  if (a != null && b == null) return `> ${f(a)} ${unit}`;
  return `${f(a!)} à ${f(b!)} ${unit}`;
}

/** Repères en pourcentage, affichés même sans test. */
export function zoneReference(sport: ZoneSport, z: ZoneDef): string[] {
  const hr = z.hr === "na" ? "FC non significative" : `${pct(z.hr[0], z.hr[1])} FC seuil`;
  if (sport === "velo") return [`${pct(z.ref[0], z.ref[1])} FTP`, hr];
  // Course : ref = [temps au km le plus rapide, le plus lent], en fraction de l'allure seuil.
  const [lo, hi] = z.ref;
  const pace = lo != null && hi != null ? `${Math.round(lo * 100)} à ${Math.round(hi * 100)} % de l'allure seuil (temps au km)`
    : lo != null ? `plus lent que ${Math.round(lo * 100)} % de l'allure seuil` : `plus rapide que l'allure seuil`;
  return [hr, pace];
}

/** Bornes chiffrées quand les seuils sont connus. */
export function zoneValues(sport: ZoneSport, z: ZoneDef, t: Thresholds): string[] {
  const out: string[] = [];
  if (sport === "velo" && t.ftp) {
    const [a, b] = z.ref;
    out.push(a == null ? `< ${Math.round(b! * t.ftp)} W` : b == null ? `> ${Math.round(a * t.ftp)} W` : `${Math.round(a * t.ftp)} à ${Math.round(b * t.ftp)} W`);
  }
  if (sport === "course" && t.thresholdPaceSec) {
    const [lo, hi] = z.ref;
    const T = t.thresholdPaceSec;
    out.push(lo != null && hi != null ? `${paceText(lo * T)} à ${paceText(hi * T)}`
      : lo != null ? `plus lent que ${paceText(lo * T)}` : `plus rapide que ${paceText(hi! * T)}`);
  }
  if (t.lthr && z.hr !== "na") {
    const [a, b] = z.hr;
    const top = b != null ? Math.round(b * t.lthr) : null;
    const capped = top && t.maxHr ? Math.min(top, t.maxHr) : top;
    out.push(a == null ? `< ${capped} bpm` : b == null ? `> ${Math.round(a * t.lthr)} bpm${t.maxHr ? ` (max ${t.maxHr})` : ""}` : `${Math.round(a * t.lthr)} à ${capped} bpm`);
  }
  return out;
}

export function hasValues(sport: ZoneSport, t: Thresholds | null | undefined) {
  if (!t) return false;
  return Boolean(t.lthr || (sport === "velo" ? t.ftp : t.thresholdPaceSec));
}

/** Protocoles proposés, repris par le coach et sur la page des zones. */
export const PROTOCOL: Record<ZoneSport, { title: string; steps: string[]; result: string }> = {
  course: {
    title: "Test de 30 minutes",
    steps: [
      "15 minutes d'échauffement très facile, avec 3 accélérations progressives de 20 secondes.",
      "30 minutes seul, sur terrain plat, à l'effort le plus élevé que tu peux tenir de façon régulière jusqu'au bout. Pars prudemment : les 10 premières minutes doivent sembler presque faciles.",
      "10 minutes de retour au calme en trottinant.",
    ],
    result: "La fréquence cardiaque moyenne des 20 dernières minutes donne ta FC seuil, l'allure moyenne des 30 minutes ton allure seuil.",
  },
  velo: {
    title: "Test de 20 minutes",
    steps: [
      "20 minutes d'échauffement progressif, dont 3 relances d'une minute.",
      "5 minutes faciles.",
      "20 minutes à l'effort le plus élevé que tu peux tenir de façon régulière, sur home trainer ou dans une longue montée régulière.",
      "10 minutes de retour au calme.",
    ],
    result: "95 % de ta puissance moyenne sur les 20 minutes donne ta FTP. La FC moyenne des 20 minutes, un peu réduite, donne ta FC seuil.",
  },
};

export const PREPARATION = [
  "La veille, une journée calme : repos ou footing très court, un vrai repas, une bonne nuit.",
  "Le jour même, mange léger 2 à 3 heures avant et bois normalement.",
  "Choisis un parcours plat et sans feux, ou un home trainer, et porte ta ceinture cardio si tu en as une.",
  "C'est un effort dur mais court. Le but n'est pas de battre un record : c'est d'être régulier du début à la fin.",
];

/** Nom du sport principal du profil, pour les titres. */
export const PROFILE_SPORT: Record<string, string> = {
  course: "Course à pied", trail: "Trail", marche: "Marche", velo: "Vélo", triathlon: "Triathlon", natation: "Natation", autre: "Endurance",
};

/**
 * Zones au ressenti seulement : marche, ou pas de montre (pas de cardio ni d'allure à lire).
 * Tant qu'aucune valeur mesurée n'existe, on n'affiche ni pourcentage ni test.
 */
export function feelOnly(profileSport: string | null | undefined, watch: string | null | undefined) {
  return profileSport === "marche" || (watch != null && watch !== "montre");
}

export const FEEL_ZONES = [
  { n: 1, name: "Facile", rpe: "2 à 4", talk: "Tu parles en phrases complètes, sans chercher ton souffle.", feel: "Respiration calme, tu pourrais continuer longtemps.", use: "Échauffement, retour au calme, récupération. La plus grande partie de tes séances.", bg: "#FDECDA", fg: "#1C1410" },
  { n: 2, name: "Soutenu", rpe: "5 à 6", talk: "Tu parles encore, mais en phrases courtes.", feel: "Tu sens que ça travaille, en restant régulier.", use: "Passages un peu plus rapides, côtes, fin de séance.", bg: "#F2A16D", fg: "#1C1410" },
  { n: 3, name: "Dur", rpe: "7 à 9", talk: "Quelques mots seulement.", feel: "Souffle court, tu ne tiendrais pas longtemps.", use: "Accélérations courtes, de quelques dizaines de secondes à quelques minutes.", bg: "#8C2E13", fg: "#FFFFFF" },
] as const;
