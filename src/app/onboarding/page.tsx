import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { Logo } from "@/components/brand";
import { requireUser } from "@/lib/auth";
import { db, schema } from "@/db";
import { Wizard, type Initial } from "./wizard";

export const metadata = { title: "Ton profil" };

export default async function OnboardingPage() {
  const user = await requireUser();
  const [p] = await db.select().from(schema.profiles).where(eq(schema.profiles.userId, user.id));
  const initial: Initial = p ? {
    firstName: p.firstName ?? undefined,
    goalChoice: p.goalName === "Marathon de Paris" ? "paris" : p.goalName ? "autre" : "aucune",
    goalName: p.goalName ?? undefined,
    goalDate: p.goalDate ?? undefined,
    goalTarget: p.goalTarget ?? undefined,
    goalDistanceKm: p.goalDistanceKm ?? undefined,
    goalElevationM: p.goalElevationM ?? undefined,
    sport: p.sport as Initial["sport"],
    sportDetail: p.sportDetail ?? undefined,
    experience: (p.experience ?? undefined) as Initial["experience"],
    weeklyVolume: p.weeklyVolume ?? undefined,
    days: p.availability?.days as Initial["days"],
    longDay: p.availability?.longDay as Initial["longDay"],
    availabilityNotes: p.availability?.notes,
    watch: p.equipment?.watch, homeTrainer: p.equipment?.homeTrainer, treadmill: p.equipment?.treadmill,
    hills: p.equipment?.hills, closedCircuit: p.equipment?.closedCircuit, clubSessions: p.equipment?.clubSessions,
  } : {};
  const c = (await cookies()).get("gg_parcours")?.value;
  const parcours = p?.source === "paris" || c === "paris" ? "paris" : "general";
  return (
    <div className="min-h-full">
      <header className="mx-auto w-full max-w-xl px-4 py-5"><Logo href="/app" /></header>
      <main className="mx-auto w-full max-w-xl px-4 pb-16"><Wizard initial={initial} parcours={parcours} /></main>
    </div>
  );
}
