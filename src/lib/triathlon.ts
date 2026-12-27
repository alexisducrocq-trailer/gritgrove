/**
 * Tout ce qui est propre au triathlon et à la natation, séparé du reste pour que le coaching
 * course et vélo reste identique (vérifié dans tests/sans-regression-course-velo.test.ts).
 */

/** Sports de profil avec de la natation : eux seuls reçoivent les consignes et l'onglet Natation. */
export function swims(sport: string | null | undefined) {
  return sport === "triathlon" || sport === "natation";
}

/** Formats de triathlon proposés à l'inscription : [clé, nom, distances]. */
export const TRI_FORMATS = [
  ["xs", "XS (découverte)", "400 m, 10 km, 2,5 km"],
  ["s", "S (sprint)", "750 m, 20 km, 5 km"],
  ["m", "M (olympique)", "1,5 km, 40 km, 10 km"],
  ["l", "L (half)", "1,9 km, 90 km, 21,1 km"],
  ["xxl", "XXL (Ironman)", "3,8 km, 180 km, 42,2 km"],
] as const;

/** Distance de l'objectif en clair. Triathlon : le format choisi. Autres sports : les kilomètres saisis. */
export function goalDistanceText(p: { sport: string; goalFormat?: string | null; goalDistanceKm?: number | null }, km: (v: number) => string = String): string {
  if (p.sport === "triathlon") {
    if (!p.goalFormat) return ""; // une ancienne distance unique n'a pas de sens pour trois disciplines
    const f = TRI_FORMATS.find(([k]) => k === p.goalFormat);
    if (!f) return `format ${p.goalFormat}`;
    const [swim, bike, run] = f[2].split(", ");
    return `format ${f[1]} : ${swim} de natation, ${bike} de vélo, ${run} de course`;
  }
  return p.goalDistanceKm ? `${km(p.goalDistanceKm)} km` : "";
}

const WEEKDAYS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];

/** Jours cités dans « Séances régulières déjà prévues » (0 = lundi). « sauf le mardi » n'est pas une séance. */
export function regularDays(text: string | null | undefined): Set<number> {
  const out = new Set<number>();
  for (const part of (text ?? "").toLowerCase().split(/[,;.\n]|\b(?=sauf\b|pas\b)/)) {
    if (/\b(pas|sauf|repos|jamais|aucune?)\b/.test(part)) continue;
    WEEKDAYS.forEach((d, i) => { if (new RegExp(`\\b${d}s?\\b`).test(part)) out.add(i); });
  }
  return out;
}

const weekdayOf = (date: string) => (new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7;

/** Vrai si une séance régulière est déclarée ce jour-là, pour un profil triathlon ou natation. */
export function hasRegularSession(p: { sport: string; equipment?: { clubSessions?: string } | null }, date: string) {
  return swims(p.sport) && regularDays(p.equipment?.clubSessions).has(weekdayOf(date));
}

/**
 * Dates d'une semaine proposée où une séance régulière est déclarée mais absente.
 * Un simple ajustement (moins de 3 séances) n'est pas contrôlé ; `taken` : dates déjà prévues au calendrier.
 */
export function missingRegularDates(p: { sport: string; equipment?: { clubSessions?: string } | null }, dates: string[], taken: string[] = []): string[] {
  if (dates.length < 3) return [];
  const sorted = [...dates].sort();
  const known = new Set([...dates, ...taken]);
  const out: string[] = [];
  const d = new Date(`${sorted[0]}T12:00:00Z`);
  for (let i = 0; i < 28; i++, d.setUTCDate(d.getUTCDate() + 1)) {
    const date = d.toISOString().slice(0, 10);
    if (date > sorted[sorted.length - 1]) break;
    if (!known.has(date) && hasRegularSession(p, date)) out.push(date);
  }
  return out;
}

/** Consignes ajoutées au contexte du coach, seulement pour les profils triathlon et natation. */
export const SWIM_RULES = `Ces règles complètent ta charte pour cet athlète.
- Séances régulières déjà prévues : quand tu proposes une semaine, mets chacune d'elles dans propose_plan, à son jour et avec sa durée, avec fixed à true. Elle compte dans le total : la durée que tu annonces est toujours celle de la proposition complète. Séance encadrée (club, entraîneur) : décris en une phrase ce qui y est travaillé, sans imposer d'étapes. Séance seul ou sans précision : propose un contenu. Exception : si le calendrier contient déjà cette séance, ne la crée pas en double.
- Répartis la semaine d'un triathlète entre natation, vélo et course selon son temps et son point faible. Un enchaînement vélo puis course compte comme deux séances, une par sport.
- Étapes de natation : « 8m » veut dire 8 minutes. Pour une distance, écris-la en km (« - 0.05km crawl souple » pour 50 mètres), jamais « 50m » : l'app affiche « 50 m » à l'athlète. Écris le repos au bord comme une étape en secondes (« - 20s repos au bord »).
- Intensité dans l'eau : le test de la parole ne marche pas et la FC de la montre est peu fiable. Emploie les trois allures de la page « Mes zones », onglet Natation : nage facile (effort 2 à 4 sur 10, souffle calme), nage soutenue (5 à 6), nage rapide (7 à 9). Il n'y a pas de test chronométré de natation dans l'app.`;

export const SWIM_ZONES = [
  { n: 1, name: "Nage facile", rpe: "2 à 4", feel: "Ta respiration reste calme et tu souffles tranquillement dans l'eau. Tu pourrais continuer longtemps.", rest: "10 à 20 secondes, juste de quoi reprendre ton souffle.", use: "Échauffement, exercices techniques, retour au calme. La plus grande partie de tes séances.", bg: "#FDECDA", fg: "#1C1410" },
  { n: 2, name: "Nage soutenue", rpe: "5 à 6", feel: "Tu as besoin de respirer plus souvent, mais ta nage reste propre et régulière.", rest: "15 à 30 secondes entre deux répétitions.", use: "Répétitions de 100 à 400 mètres, préparation de la partie natation d'une course.", bg: "#F2A16D", fg: "#1C1410" },
  { n: 3, name: "Nage rapide", rpe: "7 à 9", feel: "Tu es vite essoufflé et tes bras chauffent. Arrête la répétition si ta technique se dégrade.", rest: "30 secondes à 1 minute, ou plus si tu en as besoin.", use: "Répétitions courtes de 25 à 100 mètres, en petite quantité.", bg: "#8C2E13", fg: "#FFFFFF" },
] as const;
