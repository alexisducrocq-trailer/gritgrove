import Link from "next/link";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { getDraft } from "@/lib/coach/proposals";
import type { ProposedWorkout } from "@/db/schema";
import { AppHeader } from "../nav";
import { PlanView } from "../plan-view";
import { EmptyWeek } from "../empty-week";
import { loadTraining } from "../training";
import { hasRegularSession } from "@/lib/triathlon";

export const metadata = { title: "Plan" };

export default async function PlanPage() {
  const user = await requireUser();
  const [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.userId, user.id));
  if (!profile?.onboardedAt) redirect("/onboarding");
  const [t, draft] = await Promise.all([loadTraining(user.id), getDraft(user.id)]);
  const proposedByDate = new Map<string, ProposedWorkout[]>();
  for (const w of draft?.workouts ?? []) proposedByDate.set(w.date, [...(proposedByDate.get(w.date) ?? []), w]);

  return (
    <div className="flex min-h-full flex-col">
      <AppHeader />
      <main className="mx-auto w-full max-w-2xl space-y-5 px-4 py-5">
        <h1 className="title-cd text-[2.6rem]">Ton plan</h1>
        {!t.hasPlan ? (
          <div className="card">
            <p className="text-sm text-ink/75">{t.icuError === "down" ? "intervals.icu ne répond pas pour le moment. Ton plan s'affichera dès son retour." : "Relie intervals.icu pour voir ton plan et tes séances."}</p>
            {t.icuError !== "down" && <Link href="/connecter" className="btn-primary mt-3">Relier intervals.icu</Link>}
          </div>
        ) : (
          <>
            {draft && (
              <Link href="/app#proposition" className="flex items-center justify-between gap-3 rounded-[18px] bg-night px-4 py-3 text-white">
                <span className="text-sm"><span className="font-semibold">Une proposition t&apos;attend</span> : les séances en pointillés ne sont pas encore validées.</span>
                <span className="shrink-0 text-sm font-bold text-peach">Voir</span>
              </Link>
            )}
            {!draft && !t.days.some((d) => d.planned.length || d.done.length) ? <EmptyWeek /> : <PlanView today={t.today} days={t.days} regularity={t.regularity} showRegularity={t.showRegularity} pastWithPlan={t.pastWithPlan}
              regularityPct={t.regularityPct} proposedByDate={proposedByDate} local={t.local} isRegularDay={(d) => hasRegularSession(profile, d)} />}
          </>
        )}
      </main>
    </div>
  );
}
