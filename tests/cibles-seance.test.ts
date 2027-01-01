/** Une cible en trop dans le texte d'un bloc remplace la vraie cible dans intervals.icu (signalé le 27 déc. 2026). */
import { describe, expect, it } from "vitest";
import { checkPower, cleanSessionText } from "@/lib/session-targets";
import { localToIcuEvents } from "@/lib/local-to-icu";
import type { IcuEvent } from "@/lib/intervals";

const LONGUE = `Type : sortie longue
Ce qu'elle travaille : l'endurance de fond et ton alimentation sur le vélo.
Dans ton plan : premier jour de deux sorties longues enchaînées, environ 135 km.

Echauffement
- 20m 55-62% (179-202w)

Corps
- 4h 62-72% (202-235w) cotes max 80% (261w) mange toutes les 30 a 40 min bois regulierement

Retour au calme
- 10m 50-55% (163-179w)`;

const steps = (t: string) => t.split("\n").filter((l) => l.startsWith("-"));
const one = (line: string) => steps(cleanSessionText(line))[0];

describe("texte des blocs", () => {
  it("ne laisse que la durée et la cible, et garde les repères dans la description", () => {
    const out = cleanSessionText(LONGUE);
    expect(steps(out)).toEqual(["- 20m 55-62%", "- 4h 62-72%", "- 10m 50-55%"]);
    expect(out.split("\n").slice(3, 7)).toEqual([
      "Bloc de 20 min : 179-202w.",
      "Bloc de 4 h : 202-235w, cotes max 80% (261w) mange toutes les 30 a 40 min bois regulierement.",
      "Bloc de 10 min : 163-179w.",
      "",
    ]);
  });

  it("aucun bloc ne garde de valeur en watts, %, zone, bpm, rpm ou allure dans son texte", () => {
    for (const cue of ["plafond 225 W", "bosses sous 280 watts", "cotes max 80%", "jamais en Z4", "sous 150 bpm", "vise 90 rpm", "sous 5:30/km", "reste en zone 2"]) {
      expect(one(`- 1h 150-190w Endurance souple ${cue}`), cue).toBe("- 1h 150-190w");
      expect(cleanSessionText(`- 1h 150-190w Endurance souple ${cue}`), cue).toContain(`Endurance souple ${cue}`);
    }
  });

  it("ne prend pas un plafond pour la cible", () => {
    expect(one("- 2h endurance souple plafond 190 W")).toBe("- 2h");
    expect(one("- 2h cotes max 80% (261w) puis 62-72%")).toBe("- 2h 62-72%");
    expect(one("- 2h plafond strict 190 W")).toBe("- 2h");
  });

  it("garde la cadence et les formes structurées", () => {
    expect(one("- 8m 190-215w 85-90rpm sous 220 W")).toBe("- 8m 190-215w 85-90rpm");
    expect(one("- 10m ramp 50-75% max 80%")).toBe("- 10m ramp 50-75%");
    expect(one("- 30m Z2 HR sous 150 bpm")).toBe("- 30m Z2 HR");
  });

  it("une remarque écrite avec un tiret n'est plus lue comme un bloc", () => {
    expect(cleanSessionText("- 1h Z2\n- plafond 225 W")).toBe("À noter : plafond 225 W.\n\n- 1h Z2");
  });

  it("ne change pas un texte déjà correct, ni deux fois le même", () => {
    for (const t of ["Echauffement\n- 15m Z2\n\n5x\n- 3m Z4\n- 2m Z1", "- 15m Endurance Z2 en aisance", "- 5km 5:30/km Pace souple", "- 10m Z2-Z3 souple",
      "- 0.05km crawl souple\n- 20s repos au bord", "- 20m 75% FTP en aisance", "Plafond : 190 W\n\n- 1h 62-72%", "- 1h Z2 mange toutes les 30 min"]) expect(cleanSessionText(t)).toBe(t);
    expect(cleanSessionText(cleanSessionText(LONGUE))).toBe(cleanSessionText(LONGUE));
  });

  it("le plan gardé dans GritGrove est filtré aussi", () => {
    const [e] = localToIcuEvents([{ externalId: "gg-1", date: "2027-01-02", sport: "Ride", name: "Longue", description: LONGUE, durationMinutes: 270, doneAt: null }], "2027-01-01");
    expect(steps(e.description!)).toEqual(["- 20m 55-62%", "- 4h 62-72%", "- 10m 50-55%"]);
  });
});

describe("relecture après l'envoi", () => {
  const ev = (s: unknown[], ftp = 327) => ({ id: 1, category: "WORKOUT", start_date_local: "", workout_doc: { ftp, steps: s } }) as IcuEvent;
  it("repère une cible remplacée", () => {
    expect(checkPower("Ride", "- 4h 62-72%", ev([{ _power: { start: 203, end: 235, units: "w" } }]))).toBe("ok");
    expect(checkPower("Ride", "- 4h 62-72%", ev([{ _power: { value: 261, units: "w" } }]))).toBe("mismatch");
    expect(checkPower("Ride", "- 1h 150-190w", ev([{ _power: { value: 225, units: "w" } }]))).toBe("mismatch");
    expect(checkPower("Ride", "- 1h Z2", ev([{ power: { value: 4, units: "power_zone" } }]))).toBe("mismatch");
  });
  it("suit les répétitions, et ne conclut pas sur une réponse incomplète", () => {
    const steps = [{ reps: 5, steps: [{ power: { value: 4, units: "power_zone" } }, { power: { value: 1, units: "power_zone" } }] }];
    expect(checkPower("Ride", "5x\n- 3m Z4\n- 2m Z1", ev(steps))).toBe("ok");
    expect(checkPower("Ride", "- 1h 62-72%", ev([{}]))).toBe("unknown");
    expect(checkPower("Ride", "- 1h 62-72%", { id: 1, category: "WORKOUT", start_date_local: "" })).toBe("unknown");
    expect(checkPower("Run", "- 1h Z2", ev([]))).toBe("ok");
  });
});
