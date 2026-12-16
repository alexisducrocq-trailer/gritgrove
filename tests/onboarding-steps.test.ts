import { describe, expect, it } from "vitest";
import { onboardingSteps } from "@/app/onboarding/steps";

describe("onboarding question par question", () => {
  it("ne pose les questions sur la course qu'à qui en prépare une", () => {
    expect(onboardingSteps("course")).toContain("course");
    expect(onboardingSteps("aucune")).not.toContain("course");
    expect(onboardingSteps(null)).not.toContain("course");
  });

  it("commence par l'objectif, finit par le consentement, sans doublon et en 10 écrans au plus", () => {
    for (const goal of ["course", "aucune", null] as const) {
      const s = onboardingSteps(goal);
      expect(s[0]).toBe("objectif");
      expect(s.at(-1)).toBe("fin");
      expect(new Set(s).size).toBe(s.length);
      expect(s.length).toBeLessThanOrEqual(10);
    }
  });
});
