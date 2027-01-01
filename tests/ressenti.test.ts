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

describe("ressenti demandé le lendemain par email", async () => {
  const { sessionsToRate, feelingContent } = await import("@/lib/feeling-mail");
  const { parisClock } = await import("@/lib/reminders");
  const y = "2026-12-27";
  const acts = [
    { id: "a1", start_date_local: `${y}T08:00:00`, type: "Run", name: "Footing", moving_time: 2700 },
    { id: "a2", start_date_local: `${y}T18:00:00`, type: "Ride", moving_time: 3900 },
    { id: "a3", start_date_local: `${y}T12:00:00`, type: "Run", icu_rpe: 4, feel: 2 },
    { id: "a4", start_date_local: "2026-12-26T08:00:00", type: "Run" },
  ];

  it("ne garde que les séances de la veille sans ressenti, la plus récente d'abord", () => {
    expect(sessionsToRate(acts, new Set(), y).map((a) => a.id)).toEqual(["a2", "a1"]);
  });
  it("une séance déjà notée ou passée dans l'app ne déclenche pas d'email", () => {
    expect(sessionsToRate(acts, new Set(["a1", "a2"]), y)).toEqual([]);
  });
  it("le message nomme la séance, sa durée et les autres séances du jour", () => {
    expect(feelingContent(acts[0], 1).line).toContain("Ta séance « Footing » de 45 min est bien arrivée.");
    expect(feelingContent(acts[1], 2).line).toContain("« Ride » de 1 h 05 (et 1 autre)");
    expect(feelingContent(acts[0], 1).path).toBe("/app#ressenti");
  });
  it("9 h à Paris tombe à 8 h UTC en hiver et 7 h UTC en été", () => {
    expect(parisClock(new Date("2026-12-28T08:00:00Z")).hour).toBe(9);
    expect(parisClock(new Date("2027-06-28T07:00:00Z")).hour).toBe(9);
  });
});
