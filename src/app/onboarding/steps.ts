export type Goal = "course" | "aucune";
export type StepId = "objectif" | "course" | "sport" | "niveau" | "volume" | "visee" | "dispos" | "montre" | "terrain" | "fin";

/**
 * Ordre des questions de l'onboarding, une par écran.
 * L'écran « course » (nom, date, distance, dénivelé selon le sport) n'apparaît que pour qui prépare une course.
 */
export function onboardingSteps(goal: Goal | null): StepId[] {
  return [
    "objectif", "sport",
    ...(goal === "course" ? (["course"] as const) : []),
    "niveau", "volume", "visee", "dispos", "montre", "terrain", "fin",
  ];
}
