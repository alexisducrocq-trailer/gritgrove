import { describe, expect, it } from "vitest";
import { parisClock, reminderContent } from "@/lib/reminders";

describe("rappel du vendredi 16 h, heure de Paris", () => {
  it("en hiver, 15 h UTC correspond à 16 h à Paris", () => {
    expect(parisClock(new Date("2026-12-18T15:00:00Z"))).toEqual({ weekday: 5, hour: 16 });
    expect(parisClock(new Date("2026-12-18T14:00:00Z")).hour).toBe(15);
  });

  it("en été, 14 h UTC correspond à 16 h à Paris", () => {
    expect(parisClock(new Date("2027-06-18T14:00:00Z"))).toEqual({ weekday: 5, hour: 16 });
  });
});

describe("rappel du vendredi : message selon la situation", () => {
  it("une proposition attend : on invite à la valider", () => {
    const c = reminderContent({ kind: "proposition", sessions: 3 });
    expect(c.subject).toBe("Ta semaine prochaine est prête, deux minutes pour la valider");
    expect(c.path).toBe("/app#proposition");
  });
  it("un test de zones approche : on donne le jour et le lien de préparation", () => {
    const c = reminderContent({ kind: "test", date: "2026-12-22", sport: "course" });
    expect(c.subject).toBe("Ton test de zones arrive mardi, voici comment t'y préparer");
    expect(c.path).toBe("/app/zones?sport=course");
  });
  it("des séances faites : on les compte", () => {
    expect(reminderContent({ kind: "seances", done: 2, planned: 3 }).subject).toBe("2 séances sur 3 faites, on prépare la suite ?");
    expect(reminderContent({ kind: "seances", done: 1, planned: 0 }).subject).toBe("1 séance cette semaine, on prépare la suite ?");
  });
  it("sinon, le message habituel", () => {
    expect(reminderContent({ kind: "general" }).subject).toBe("On fait le point sur ta semaine ?");
  });
});
