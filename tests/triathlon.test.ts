import { describe, expect, it } from "vitest";
import { TOOL_DEFS, toolDefsFor } from "@/lib/coach/tools";
import { goalDistanceText, hasRegularSession, missingRegularDates, regularDays } from "@/lib/triathlon";
import { readNumber, toInt, toNumber } from "@/app/onboarding/numbers";
import { countSessions, upcomingSentence } from "@/lib/week-count";
import { readableSession } from "@/lib/session-text";

const ines = { sport: "triathlon", equipment: { clubSessions: "piscine le mardi midi, 45 minutes dans l'eau" } };

describe("séances régulières déclarées", () => {
  it("reconnaît les jours cités", () => {
    expect([...regularDays("piscine le mardi midi, 45 minutes dans l'eau")]).toEqual([1]);
    expect([...regularDays("club les Mardis et jeudis")]).toEqual([1, 3]);
    expect([...regularDays("natation le lundi sauf le mardi")]).toEqual([0]);
    expect(regularDays("piscine quand je peux").size).toBe(0);
    expect(regularDays(undefined).size).toBe(0);
  });

  it("signale la piscine du mardi absente de la semaine (Inès, 27 déc.)", () => {
    const week = ["2026-12-28", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-02", "2027-01-03"];
    expect(hasRegularSession(ines, "2026-12-29")).toBe(true);
    expect(missingRegularDates(ines, week)).toEqual(["2026-12-29"]);
    expect(missingRegularDates(ines, [...week, "2026-12-29"])).toEqual([]);
    expect(missingRegularDates(ines, week, ["2026-12-29"])).toEqual([]); // déjà au calendrier de l'athlète
    expect(missingRegularDates(ines, ["2026-12-28", "2026-12-30"])).toEqual([]); // simple ajustement
  });

  it("le coach peut marquer une séance « déjà prévue », sans modifier les outils communs", () => {
    const before = JSON.stringify(TOOL_DEFS);
    expect(JSON.stringify(toolDefsFor("triathlon"))).toContain('"fixed"');
    expect(JSON.stringify(TOOL_DEFS)).toBe(before);
    expect(before).not.toContain('"fixed"');
  });
});

describe("distance de l'objectif", () => {
  it("refuse plusieurs nombres au lieu d'inventer 750 km", () => {
    expect(readNumber("750 m, 20 km, 5 km")).toBe("ambigu");
    expect(readNumber("10 ou 21")).toBe("ambigu");
    expect(toNumber("750 m, 20 km, 5 km")).toBeUndefined();
  });
  it("lit toujours les saisies habituelles en course et vélo", () => {
    expect(["42,195", "21,1", "21.1 km", " 10 ", "10km", "180"].map(toNumber)).toEqual([42.195, 21.1, 21.1, 10, 10, 180]);
    expect(["1500", "1 500", "1 500 m", "10 000 D+", "", "0"].map(toInt)).toEqual([1500, 1500, 1500, 10000, undefined, undefined]);
  });
  it("affiche le format du triathlon, jamais une ancienne distance unique", () => {
    expect(goalDistanceText({ sport: "triathlon", goalFormat: "s" })).toBe("format S (sprint) : 750 m de natation, 20 km de vélo, 5 km de course");
    expect(goalDistanceText({ sport: "triathlon", goalFormat: "m" })).toContain("1,5 km de natation");
    expect(goalDistanceText({ sport: "triathlon", goalFormat: "1 km, 30 km, 8 km" })).toBe("format 1 km, 30 km, 8 km");
    expect(goalDistanceText({ sport: "triathlon", goalDistanceKm: 750.205 })).toBe("");
    expect(goalDistanceText({ sport: "velo", goalDistanceKm: 120 })).toBe("120 km");
  });
});

describe("nombre de séances de la semaine", () => {
  const day = (state: string, planned = 0, done = 0) => ({ state, planned, done });
  it("compte les séances et non les jours", () => {
    const week = [day("planned", 1), day("planned", 1), day("rest"), day("planned", 2), day("planned", 1), day("planned", 2), day("planned", 1)];
    const c = countSessions(week);
    expect(c).toEqual({ sessions: 8, done: 0, days: 6 });
    expect(upcomingSentence(c.sessions, c.days, "lun. 28 déc.")).toBe("8 séances prévues sur 6 jours, à partir du lun. 28 déc.");
  });
  it("ne change rien avec une séance par jour", () => {
    // 2 activités pour une séance prévue (montre arrêtée puis relancée), une sortie hors plan, une manquée.
    expect(countSessions([day("done", 1, 2), day("done", 0, 1), day("missed", 1), day("proposed"), day("planned", 1)])).toEqual({ sessions: 4, done: 2, days: 4 });
    expect(upcomingSentence(3, 3, "lun. 4 mai")).toBe("3 séances prévues, à partir du lun. 4 mai.");
    expect(upcomingSentence(1, 1, "lun. 4 mai")).toBe("1 séance prévue, à partir du lun. 4 mai.");
  });
});

describe("consigne lisible dans l'app", () => {
  it("piscine : minutes en toutes lettres, accents et répétitions", () => {
    const raw = "Echauffement\n- 8m nage facile et souple\n\nEducatifs\n4x\n- 1m crawl un bras\n- 30s repos au bord\n\nCorps 6x\n- 2m crawl regulier\n- 0.05km crawl\n- 0.4km nage tres facile";
    expect(readableSession(raw, "Swim", 45)).toBe("Échauffement\n- 8 min nage facile et souple\n\nÉducatifs\n4 fois\n- 1 min crawl un bras\n- 30 s repos au bord\n\nCorps 6 fois\n- 2 min crawl régulier\n- 50 m crawl\n- 400 m nage très facile");
  });
  it("piscine : « 50m » écrit par erreur pour 50 mètres n'est pas changé en minutes", () => {
    expect(readableSession("- 50m crawl\n- 100m dos", "Swim", 60)).toBe("- 50m crawl\n- 100m dos");
  });
  it("course et vélo : seules les durées changent, jamais les allures, zones, watts, distances ni dénivelés", () => {
    expect(readableSession("- 1h30 Z2\n- 1m30 Z4\n- 3m 5:30/km Pace\n- 20m 95% FTP 90rpm\n- 10m 220-240w\n- 2km Z3\n- 5.5km Z2\n- 15m cote, 50m D+", "Ride", 120))
      .toBe("- 1 h 30 Z2\n- 1 min 30 Z4\n- 3 min 5:30/km Pace\n- 20 min 95% FTP 90rpm\n- 10 min 220-240w\n- 2km Z3\n- 5.5km Z2\n- 15 min cote, 50m D+");
    expect(readableSession("- 400m vite", "Run", 60)).toBe("- 400m vite");
  });
  it("remet les accents vus en ligne le 27 déc.", () => {
    expect(readableSession("- 22m facile, phrases completes\n- 30m effort le plus eleve\n- 1m allonge la coulee", "Run", 60))
      .toBe("- 22 min facile, phrases complètes\n- 30 min effort le plus élevé\n- 1 min allonge la coulée");
  });
  it("laisse intactes les phrases d'explication", () => {
    const intro = "Type : seuil\nCe qu'elle travaille : tenir l'allure 10 km, 3 x 10 min.\nDans ton plan : elle prépare la sortie longue.";
    expect(readableSession(intro, "Run", 60)).toBe(intro);
  });
});
