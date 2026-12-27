"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { CONSENT_VERSION } from "@/lib/env";

const DAYS = ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"] as const;

const Onboarding = z.object({
  firstName: z.string().trim().max(40).optional(),
  sport: z.enum(["course", "trail", "marche", "velo", "triathlon", "natation", "autre"]),
  sportDetail: z.string().trim().max(80).optional(),
  goalName: z.string().trim().max(120).optional(),
  goalDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  goalTarget: z.string().trim().max(120).optional(),
  goalDistanceKm: z.number().positive().max(2000).optional(),
  goalFormat: z.string().trim().max(80).optional(),
  goalElevationM: z.number().int().min(0).max(30000).optional(),
  experience: z.enum(["debutant", "premier_marathon", "confirme"]),
  weeklyVolume: z.string().trim().max(60),
  days: z.record(z.enum(DAYS), z.number().int().min(0).max(600)),
  longDay: z.enum(DAYS).optional(),
  availabilityNotes: z.string().trim().max(500).optional(),
  watch: z.enum(["montre", "telephone", "aucun"]),
  homeTrainer: z.boolean(),
  treadmill: z.boolean(),
  hills: z.enum(["aucun", "un_peu", "beaucoup"]),
  closedCircuit: z.boolean(),
  clubSessions: z.string().trim().max(200).optional(),
  consent: z.literal(true),
});

async function parcoursCookie() {
  const v = (await cookies()).get("gg_parcours")?.value;
  return v === "paris" || v === "general" ? { source: v } : {};
}

export type OnboardingInput = z.input<typeof Onboarding>;

export async function saveOnboarding(input: OnboardingInput): Promise<{ error?: string }> {
  const user = await requireUser();
  const parsed = Onboarding.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues.some((i) => i.path[0] === "consent")
      ? "Ton accord est nécessaire pour que le coach lise tes données d'entraînement."
      : "Certaines réponses sont incomplètes." };
  }
  const d = parsed.data;
  const values = {
    userId: user.id,
    firstName: d.firstName || null,
    sport: d.sport,
    sportDetail: d.sport === "autre" ? d.sportDetail || null : null,
    goalName: d.goalName || null,
    goalDate: d.goalDate || null,
    goalTarget: d.goalTarget || null,
    goalDistanceKm: d.sport === "triathlon" ? null : d.goalDistanceKm ?? null,
    goalFormat: d.sport === "triathlon" ? d.goalFormat || null : null,
    goalElevationM: d.goalElevationM ?? null,
    experience: d.experience,
    weeklyVolume: d.weeklyVolume,
    availability: { days: d.days, longDay: d.longDay, notes: d.availabilityNotes || undefined },
    equipment: { watch: d.watch, homeTrainer: d.homeTrainer, treadmill: d.treadmill, hills: d.hills, closedCircuit: d.closedCircuit, clubSessions: d.clubSessions || undefined },
    ...(await parcoursCookie()),
    onboardedAt: new Date(),
    updatedAt: new Date(),
  };
  await db.insert(schema.profiles).values(values).onConflictDoUpdate({ target: schema.profiles.userId, set: values });
  await db.update(schema.users).set({ consentHealthAt: new Date(), consentVersion: CONSENT_VERSION }).where(eq(schema.users.id, user.id));

  // La montre se relie plus tard, au moment d'envoyer les premières séances.
  // Le coach prépare tout de suite la première semaine (envoi automatique sur la page Coach).
  redirect("/app/coach?premiere=1");
}
