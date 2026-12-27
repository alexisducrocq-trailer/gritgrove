/**
 * Consigne d'une séance, lisible par une personne. Le texte enregistré et envoyé à intervals.icu garde
 * le format de la montre (« 8m » = 8 minutes, « 0.05km » = 50 mètres, sans accents) : on ne change que l'affichage.
 */

/** Mots écrits sans accents pour la montre. Seulement des formes qui n'existent pas en français sans accent. */
const ACCENTS: Record<string, string> = {
  echauffement: "échauffement", educatif: "éducatif", educatifs: "éducatifs", tres: "très",
  regulier: "régulier", reguliers: "réguliers", reguliere: "régulière", regulieres: "régulières", regulierement: "régulièrement",
  leger: "léger", legers: "légers", legere: "légère", legeres: "légères", legerement: "légèrement",
  recuperation: "récupération", recup: "récup", acceleration: "accélération", accelerations: "accélérations",
  modere: "modéré", moderee: "modérée", foulee: "foulée", foulees: "foulées", montee: "montée", montees: "montées",
  detendu: "détendu", detendue: "détendue", cotes: "côtes", velo: "vélo", seance: "séance", etirements: "étirements",
  frequence: "fréquence", epaule: "épaule", epaules: "épaules", apres: "après", meme: "même", etre: "être", depart: "départ",
  complete: "complète", completes: "complètes", eleve: "élevé", elevee: "élevée", coulee: "coulée", coulees: "coulées",
  derniere: "dernière", dernieres: "dernières", premiere: "première", premieres: "premières", repetition: "répétition", repetitions: "répétitions",
  frequences: "fréquences", controlee: "contrôlée", acceleree: "accélérée", energie: "énergie", resistance: "résistance", equilibre: "équilibre",
};
const WORDS = new RegExp(`(?<![\\p{L}])(${Object.keys(ACCENTS).join("|")})(?![\\p{L}])`, "giu");

function withAccents(text: string) {
  return text.replace(WORDS, (w) => {
    const a = ACCENTS[w.toLowerCase()];
    return w[0] === w[0].toUpperCase() ? a[0].toUpperCase() + a.slice(1) : a;
  });
}

// Une durée isolée : 8m, 30s, 1h, 1h30, 1h30m, 1m30, 1m30s. Ni 5km, ni 5:30/km, ni +50m, ni 100m D+.
const DURATION = /(?<![\p{L}\d.,:/+])(?:(\d+)h(?:(\d{1,2})m?)?|(\d+)m(?:(\d{1,2})s?)?|(\d+)s)(?![\p{L}\d/%]|\s*D\+)/gu;

function stepLine(line: string, sport: string, totalMinutes?: number) {
  return line
    .replace(DURATION, (whole, h, hm, m, ms, s) => {
      if (h) return hm ? `${h} h ${hm.padStart(2, "0")}` : `${h} h`;
      if (s) return `${s} s`;
      const min = Number(m);
      // Plus long que la séance, ou longueur de bassin ronde : c'étaient des mètres, on laisse tel quel.
      if ((totalMinutes && min > totalMinutes) || (sport === "Swim" && !ms && min >= 50 && min % 25 === 0)) return whole;
      return ms ? `${m} min ${ms.padStart(2, "0")}` : `${m} min`;
    })
    .replace(/(?<![\p{L}\d.,:/])0[.,](\d{1,3})\s?km(?!\p{L})/gu, (_, d: string) => `${Number(d.padEnd(3, "0"))} m`);
}

export function readableSession(text: string, sport = "", totalMinutes?: number): string {
  return withAccents(text.split("\n").map((line) =>
    /^\s*- /.test(line) ? stepLine(line, sport, totalMinutes)
      // Répétitions : « 6x » seul, ou en fin de titre (« Corps 6x »).
      : line.replace(/^(.{0,40}?)(?<![\p{L}\d])(\d+)x\s*$/u, "$1$2 fois"),
  ).join("\n"));
}
