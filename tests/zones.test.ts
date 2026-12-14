import { describe, expect, it } from "vitest";
import { ZONES, hasValues, paceText, parsePace, zoneValues } from "@/lib/zones";

describe("allures", () => {
  it("lit les formats saisis par l'athlète", () => {
    expect(parsePace("4:45")).toBe(285);
    expect(parsePace("4'45")).toBe(285);
    expect(parsePace(" 5:05 ")).toBe(305);
  });

  it("refuse les allures impossibles ou mal écrites", () => {
    expect(parsePace("1:30")).toBeNull();
    expect(parsePace("16:00")).toBeNull();
    expect(parsePace("rapide")).toBeNull();
  });

  it("affiche une allure en minutes et secondes", () => {
    expect(paceText(285)).toBe("4:45/km");
    expect(paceText(300)).toBe("5:00/km");
  });
});

describe("zones", () => {
  it("chaque sport a ses zones numérotées dans l'ordre", () => {
    expect(ZONES.course.map((z) => z.n)).toEqual([1, 2, 3, 4, 5]);
    expect(ZONES.velo.map((z) => z.n)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("calcule des bornes en watts et en bpm pour le vélo", () => {
    for (const z of ZONES.velo) {
      const v = zoneValues("velo", z, { ftp: 250, lthr: 165, maxHr: 185 });
      expect(v[0]).toMatch(/W$/);
      expect(v.join(" ")).not.toMatch(/NaN|undefined|null/);
    }
  });

  it("calcule des allures pour la course", () => {
    for (const z of ZONES.course) {
      const v = zoneValues("course", z, { thresholdPaceSec: 285, lthr: 170, maxHr: 190 });
      expect(v.length).toBeGreaterThan(0);
      expect(v.join(" ")).not.toMatch(/NaN|undefined|null/);
    }
  });

  it("sait quand des seuils personnels sont connus", () => {
    expect(hasValues("course", null)).toBe(false);
    expect(hasValues("course", { ftp: 250 })).toBe(false);
    expect(hasValues("velo", { ftp: 250 })).toBe(true);
  });
});
