import { describe, expect, it } from "vitest";
import { activityLine, hasImportedFeeling } from "@/lib/coach/context";

const base = { id: "i1", start_date_local: "2026-12-20T09:00:00", type: "Run", moving_time: 1800 };

describe("ressenti d'une séance", () => {
  it("ne redemande pas le ressenti quand la montre l'a déjà fourni", () => {
    expect(hasImportedFeeling({ ...base, icu_rpe: 6, feel: 2 })).toBe(true);
  });
  it("le demande si le fichier importé n'a pas de RPE ou pas de niveau d'énergie", () => {
    expect(hasImportedFeeling(base)).toBe(false);
    expect(hasImportedFeeling({ ...base, icu_rpe: 6 })).toBe(false);
    expect(hasImportedFeeling({ ...base, feel: 3 })).toBe(false);
  });
  it("transmet au coach le niveau d'énergie venu de intervals.icu", () => {
    expect(activityLine({ ...base, icu_rpe: 7, feel: 4 })).toContain("RPE 7 | énergie faible");
  });
});
