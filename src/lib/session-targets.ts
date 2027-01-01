import type { IcuEvent } from "./intervals";

/**
 * Cibles des blocs envoyés à intervals.icu.
 *
 * intervals.icu relit toute la ligne d'un bloc (ligne commençant par « - ») et garde la DERNIÈRE cible qu'il y trouve.
 * « - 4h 62-72% cotes max 80% » devient donc 4 h à 80 % (vérifié le 1er janvier 2027 sur intervals.icu).
 * Un bloc ne doit contenir qu'une durée et une cible : les autres repères chiffrés vont dans la description générale.
 */

const SEP = String.raw`\s?-\s?`;
const DURATION = /(?<![\p{L}\d.,:/+-])(?:\d+h(?:\d+m?)?(?:\d+s)?|\d+m(?:\d+s?)?|\d+s|\d+\s?min|\d+(?:[.,]\d+)?\s?(?:km|mtr|mi))(?![\p{L}\d/%])/iu;
const TARGET = new RegExp(String.raw`(?<![\p{L}\d.,:/+-])(?:ramp\s+)?(?:` + [
  String.raw`\d+(?:\s?w)?${SEP}\d+\s?w(?:atts?)?`, String.raw`\d+\s?w(?:atts?)?`,
  String.raw`(?:\d+(?:[.,]\d+)?\s?%?${SEP})?\d+(?:[.,]\d+)?\s?%(?:\s?(?:ftp|lthr|hr|pace|mmp(?:\s\d+[ms])?)(?!\p{L}))?`,
  String.raw`C?Z\d(?:${SEP}C?Z?\d)?(?:\s(?:hr|lthr|pace)(?!\p{L}))?`,
  String.raw`\d{1,2}:\d{2}(?:${SEP}\d{1,2}:\d{2})?\s?/\s?(?:km|mi|100m)(?:\s?pace)?`,
].join("|") + String.raw`)(?![\p{L}\d])`, "giu");
const CADENCE = /^\s*\d+(?:\s?rpm)?(?:\s?-\s?\d+)?\s?rpm(?!\p{L})/iu;
/** Un plafond ou une limite n'est pas la cible du bloc. */
const LIMIT = /(?:max\p{L}*|plafond\p{L}*|sous|jamais|moins de|plus de|(?:dessus|dessous) de|limite|d[ée]pass\p{L}*)(?:\s+(?:en|a|à|la|le|les|de|strict|:))*[\s:(]*$/iu;
/** Nombre avec une unité de cible, zone ou allure : rien de tout cela dans le texte d'un bloc. */
const RISKY = /\d\s?(?:w|watts?|%|bpm|rpm|tr\/min|\/\s?(?:km|mi|100m))(?!\p{L})|(?<!\p{L})(?:C?Z|zones?)\s?\d|\d[:']\d{2}(?!\d)/iu;

type Step = { duration: string; target: string; cadence: string; cue: string };

const isStep = (line: string) => /^\s*-\s*\S/.test(line);

function parseStep(line: string): Step {
  let rest = line.replace(/^\s*-\s*/, "");
  const duration = rest.match(DURATION)?.[0] ?? "";
  // La durée est retirée pour que « 4h 62-72% » et « 62-72% 4h » se lisent pareil.
  if (duration) rest = rest.replace(DURATION, " ");
  let end = 0, afterLimit = false, target = "", cadence = "";
  for (const m of rest.matchAll(TARGET)) {
    const between = rest.slice(end, m.index);
    // « max 80% (261w) » : la valeur entre parenthèses répète la limite.
    const limit = LIMIT.test(between) || (afterLimit && /^[\s(,/]*$/.test(between));
    if (!limit) {
      target = m[0];
      const after = rest.slice(m.index + target.length);
      cadence = after.match(CADENCE)?.[0] ?? "";
      rest = `${rest.slice(0, m.index)} ${after.slice(cadence.length)}`;
      break;
    }
    afterLimit = true;
    end = m.index + m[0].length;
  }
  return { duration, target, cadence: cadence.trim(), cue: rest };
}

function tidy(cue: string) {
  return cue.replace(/\(\s*\)/g, " ").replace(/\s+/g, " ").trim()
    .replace(/^\(([^()]*)\)\s*(?=(.?))/, (_, inside: string, next: string) => (next ? `${inside}, ` : inside))
    .replace(/^[\s,;:.-]+|[\s,;:.-]+$/g, "");
}

/** « 4h » en « 4 h », « 20m » en « 20 min » : la consigne déplacée est lue par une personne. */
const spokenDuration = (d: string) => d
  .replace(/^(\d+)h(\d+)m?$/i, "$1 h $2").replace(/^(\d+)h$/i, "$1 h").replace(/^(\d+)m$/i, "$1 min")
  .replace(/^(\d+)m(\d+)s?$/i, "$1 min $2").replace(/^(\d+)s$/i, "$1 s");

/**
 * Retire du texte de chaque bloc tout repère chiffré en plus de la cible, et le déplace dans la description générale.
 * Un texte sans problème ressort identique, caractère pour caractère.
 */
export function cleanSessionText(text: string): string {
  const moved: string[] = [];
  const lines: string[] = [];
  for (const line of text.split("\n")) {
    const step = isStep(line) ? parseStep(line) : null;
    if (!step || !RISKY.test(step.cue)) { lines.push(line); continue; }
    const note = tidy(step.cue);
    // Ligne sans durée : ce n'était pas un bloc mais une remarque écrite avec un tiret.
    const label = step.duration ? `Bloc de ${spokenDuration(step.duration)}` : "À noter";
    const sentence = `${label} : ${note}.`;
    if (!moved.includes(sentence)) moved.push(sentence);
    if (step.duration) lines.push(["-", step.duration, step.target, step.cadence].filter(Boolean).join(" "));
  }
  if (!moved.length) return text;
  // Après les lignes d'explication du début (« Type : ... ») si elles existent, sinon tout en haut.
  if (/^\s*Type\s*:/i.test(lines[0] ?? "")) {
    const stop = lines.findIndex((l) => !l.trim() || isStep(l));
    lines.splice(stop < 0 ? lines.length : stop, 0, ...moved);
    return lines.join("\n");
  }
  return [...moved, "", ...lines].join("\n");
}

const BIKE = new Set(["Ride", "VirtualRide", "GravelRide", "MountainBikeRide"]);

type Value = { start?: number | null; end?: number | null; value?: number | null; units?: string | null };
type DocStep = { steps?: DocStep[] | null; power?: Value | null; _power?: Value | null };

const leaves = (steps: DocStep[]): DocStep[] => steps.flatMap((s) => (s.steps?.length ? leaves(s.steps) : [s]));
function middle(v: Value | null | undefined): number | null {
  if (!v) return null;
  if (v.start != null && v.end != null) return (v.start + v.end) / 2;
  return v.value ?? v.start ?? v.end ?? null;
}

/**
 * Compare la séance relue dans intervals.icu (resolve=true) à ce que son texte prescrit. Vélo seulement.
 * "unknown" : réponse incomplète, on ne conclut pas.
 */
export function checkPower(sport: string, text: string, event: IcuEvent): "ok" | "mismatch" | "unknown" {
  if (!BIKE.has(sport)) return "ok";
  const expected = text.split("\n").filter(isStep).map(parseStep);
  if (!expected.some((s) => s.target)) return "ok";
  const doc = event.workout_doc as { ftp?: number | null; steps?: DocStep[] | null } | null | undefined;
  if (!doc?.steps) return "unknown";
  const actual = leaves(doc.steps);
  if (actual.length !== expected.length) return "unknown";

  let unknown = false;
  for (const [i, { target }] of expected.entries()) {
    if (!target || /hr|pace|mmp|\//i.test(target)) continue; // pas une cible de puissance calculable ici
    const nums = (target.match(/\d+(?:[.,]\d+)?/g) ?? []).map((n) => Number(n.replace(",", ".")));
    const mid = nums.reduce((a, n) => a + n, 0) / nums.length;
    const { power, _power } = actual[i];
    if (/z/i.test(target)) {
      // Zone : les bornes en watts dépendent des réglages de l'athlète, on compare le numéro de zone.
      const got = middle(power);
      if (got == null || !power?.units) unknown = true;
      else if (power.units !== "power_zone" || got !== mid) return "mismatch";
      continue;
    }
    const watts = /w/i.test(target) ? mid : doc.ftp ? (mid * doc.ftp) / 100 : null;
    const got = middle(_power);
    if (watts == null || got == null) unknown = true;
    else if (Math.abs(got - watts) > Math.max(5, watts * 0.03)) return "mismatch";
  }
  return unknown ? "unknown" : "ok";
}
