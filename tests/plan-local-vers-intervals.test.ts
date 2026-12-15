import { describe, expect, it } from "vitest";
import { localToIcuEvents } from "@/lib/local-to-icu";

const row = (date: string, done = false) => ({
  externalId: `gg-${date}`, date, sport: "Run", name: `Footing ${date}`, description: "45 min tranquille",
  durationMinutes: 45, doneAt: done ? new Date() : null,
});

describe("séances validées sans montre, envoyées quand la montre est reliée", () => {
  it("n'envoie que les séances à venir et pas encore faites", () => {
    const events = localToIcuEvents([row("2026-12-14"), row("2026-12-15", true), row("2026-12-15"), row("2026-12-18")], "2026-12-15");
    expect(events.map((e) => e.start_date_local)).toEqual(["2026-12-15T00:00:00", "2026-12-18T00:00:00"]);
  });

  it("garde le même identifiant pour ne pas créer de doublon dans intervals.icu", () => {
    const [e] = localToIcuEvents([row("2026-12-18")], "2026-12-15");
    expect(e).toMatchObject({ category: "WORKOUT", type: "Run", moving_time: 2700, external_id: "gg-2026-12-18" });
  });
});
