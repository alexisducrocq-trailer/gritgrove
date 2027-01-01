/**
 * Le triathlon est une cible annexe : ce fichier garantit que le coach reçoit, pour la course, le trail,
 * la marche et le vélo, exactement les mêmes consignes et les mêmes outils qu'avant son ajout (27 déc. 2026).
 * 1er janv. 2027 : charte changée pour tous, une seule cible par bloc (voir tests/cibles-seance.test.ts).
 * Si tu changes volontairement la charte ou les outils pour tout le monde, mets à jour l'empreinte concernée.
 */
import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { COACH_CHARTER } from "@/lib/coach/prompt";
import { TOOL_DEFS, toolDefsFor } from "@/lib/coach/tools";
import { buildContext, profileText } from "@/lib/coach/context";
import { hasRegularSession, missingRegularDates } from "@/lib/triathlon";
import { zoneSportsFor } from "@/lib/zone-tests";
import type { schema } from "@/db";

vi.mock("@/lib/zone-tests", async (original) => ({ ...(await original<object>()), zoneTestsText: async () => "aucun test" }));
vi.mock("@/lib/local-plan", async (original) => ({ ...(await original<object>()), localPlanText: async () => "aucune séance" }));

const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const profile = (sport: string) => ({
  userId: "x", sport, firstName: "Paul", goalName: "Semi de Lille", goalDistanceKm: 21.1, goalElevationM: 120, goalTarget: "1 h 50",
  experience: "confirme", weeklyVolume: "4 à 6 h", availability: { days: { lun: 0, mar: 60 } },
  equipment: { watch: "montre", homeTrainer: false, treadmill: false, hills: "un_peu", closedCircuit: true, clubSessions: "fractionné le mercredi à 19 h 30" },
}) as unknown as typeof schema.profiles.$inferSelect;

const OTHERS = ["course", "trail", "marche", "velo", "autre"];

describe("course et vélo inchangés par le triathlon", () => {
  it("même charte et mêmes outils qu'avant", () => {
    expect(sha(COACH_CHARTER)).toBe("7c0fcfd07c57d1a2193083367131d823172770c6c7f5cf8e57bbd4bd24ced3b7");
    expect(sha(JSON.stringify(TOOL_DEFS))).toBe("8bce94f573542280bebb5a9f47fbc8183e373296172054c2b9637b9a2a78101a");
    for (const s of OTHERS) expect(toolDefsFor(s)).toBe(TOOL_DEFS);
  });

  it("même profil transmis au coach, sans règle de natation", async () => {
    expect(profileText(profile("course"))).toBe([
      "Prénom : Paul", "Sport principal : course", "Objectif : Semi de Lille (21.1 km, 120 m D+), visée : 1 h 50",
      "Niveau déclaré : confirmé, habitué des compétitions et des plans", "Volume actuel déclaré : 4 à 6 h",
      "Disponibilités : lundi repos, mardi 60 min",
      "Matériel et terrain : montre GPS, home trainer non, tapis non, dénivelé accessible un peu, circuit fermé oui",
      "Séances régulières déjà prévues (club, seul ou entre amis) : fractionné le mercredi à 19 h 30",
    ].join("\n"));
    for (const s of OTHERS) expect(await buildContext(profile(s), null)).not.toMatch(/natation/i);
    expect(await buildContext(profile("triathlon"), null)).toMatch(/RÈGLES PROPRES AU TRIATHLON/);
  });

  it("mêmes zones, et pas de rappel sur les séances régulières", () => {
    expect(zoneSportsFor("course")).toEqual(["course"]);
    expect(zoneSportsFor("trail")).toEqual(["course"]);
    expect(zoneSportsFor("velo")).toEqual(["velo"]);
    expect(hasRegularSession(profile("course"), "2026-12-30")).toBe(false);
    expect(missingRegularDates(profile("velo"), ["2026-12-28", "2026-12-29", "2026-12-31"])).toEqual([]);
  });
});
