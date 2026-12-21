import { describe, expect, it } from "vitest";
import { addDays, buildWeeks, freshness, projectCtl, verdict, type BilanWeek } from "@/lib/bilan";
import type { IcuActivity, IcuEvent } from "@/lib/intervals";

const ev = (date: string, min: number): IcuEvent => ({ id: Math.random(), category: "WORKOUT", start_date_local: `${date}T00:00:00`, moving_time: min * 60 });
const act = (date: string, min: number): IcuActivity => ({ id: String(Math.random()), type: "Run", start_date_local: `${date}T08:00:00`, moving_time: min * 60 });
const week = (ratio: number | null): BilanWeek => ({ ws: "2026-12-07", plannedSec: 3600, doneSec: 0, plannedCount: 1, doneCount: 0, ratio, ctl: null, current: false, future: false });

describe("bilan : semaines", () => {
  // Lundi 21 décembre 2026
  const today = "2026-12-21";

  it("range séances et activités dans la bonne semaine, du lundi au dimanche", () => {
    const weeks = buildWeeks({
      today, past: 2, ahead: 1, ctlByDay: new Map([["2026-12-13", 30]]),
      events: [ev("2026-12-07", 60), ev("2026-12-13", 60), ev("2026-12-28", 45), { ...ev("2026-12-08", 99), category: "NOTE" }],
      acts: [act("2026-12-13", 30), act("2026-12-14", 40)],
    });
    expect(weeks.map((w) => w.ws)).toEqual(["2026-12-07", "2026-12-14", "2026-12-21", "2026-12-28"]);
    expect(weeks[0]).toMatchObject({ plannedSec: 7200, doneSec: 1800, ratio: 0.25, ctl: 30, current: false });
    expect(weeks[1]).toMatchObject({ plannedSec: 0, doneSec: 2400, ratio: null });
    expect(weeks[2]).toMatchObject({ current: true, future: false });
    expect(weeks[3]).toMatchObject({ future: true, plannedSec: 2700, ratio: null });
  });

  it("plafonne le plan suivi à 100 %", () => {
    const [w] = buildWeeks({ today, past: 1, ahead: 0, ctlByDay: new Map(), events: [ev("2026-12-15", 30)], acts: [act("2026-12-15", 90)] });
    expect(w.ratio).toBe(1);
  });
});

describe("bilan : condition", () => {
  it("baisse sans séance prévue et monte avec des séances chargées", () => {
    const rest = projectCtl({ date: "2026-12-20", ctl: 36 }, new Map(), 14);
    expect(rest.get("2027-01-03")!).toBeLessThan(36);
    expect(rest.get("2027-01-03")!).toBeGreaterThan(25);
    const load = new Map(Array.from({ length: 14 }, (_, i) => [addDays("2026-12-21", i), 80] as [string, number]));
    const up = projectCtl({ date: "2026-12-20", ctl: 36 }, load, 14);
    expect(up.get("2027-01-03")!).toBeGreaterThan(36);
  });

  it("traduit la fraîcheur en mots", () => {
    expect(freshness({ ctl: 40, atl: 70 })?.tone).toBe("warn");
    expect(freshness({ ctl: 40, atl: 26 })).toMatchObject({ value: 14, tone: "good" });
    expect(freshness({ ctl: 40 })).toBeNull();
  });
});

describe("bilan : verdict du coach", () => {
  const base = { ctlNow: 36, ctl4wAgo: 42, fresh: null };

  it("signale un calendrier vide et un plan qui ne passe pas", () => {
    const v = verdict({ ...base, pastWeeks: [week(0.3), week(0.4), week(0.35)], upcoming: 0 });
    expect(v.title).toMatch(/calendrier est vide/);
    expect(v.points.join(" ")).toMatch(/35 %/);
    expect(v.points.join(" ")).toMatch(/baisse de 6 points/);
  });

  it("félicite quand le plan est tenu et la condition monte", () => {
    const v = verdict({ ...base, ctlNow: 45, ctl4wAgo: 40, pastWeeks: [week(1), week(0.9), week(0.85)], upcoming: 4 });
    expect(v.title).toBe("Tu tiens ton plan, et ça se voit");
    expect(v).toMatchObject({ pct: 92, planWeeks: 3 });
  });

  it("n'emploie ni sigle ni tiret cadratin", () => {
    const v = verdict({ ...base, pastWeeks: [week(0.6)], upcoming: 1, fresh: freshness({ ctl: 30, atl: 60 }) });
    const all = [v.title, v.lead, v.ask, ...v.points].join(" ");
    expect(all).not.toMatch(/CTL|ATL|TSB|—/);
  });
});
