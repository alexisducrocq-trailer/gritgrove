import { describe, expect, it } from "vitest";
import { parisClock } from "@/lib/reminders";

describe("rappel du vendredi 16 h, heure de Paris", () => {
  it("en hiver, 15 h UTC correspond à 16 h à Paris", () => {
    expect(parisClock(new Date("2026-12-18T15:00:00Z"))).toEqual({ weekday: 5, hour: 16 });
    expect(parisClock(new Date("2026-12-18T14:00:00Z")).hour).toBe(15);
  });

  it("en été, 14 h UTC correspond à 16 h à Paris", () => {
    expect(parisClock(new Date("2027-06-18T14:00:00Z"))).toEqual({ weekday: 5, hour: 16 });
  });
});
