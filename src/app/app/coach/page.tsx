import Link from "next/link";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { IntervalsClient } from "@/lib/intervals";
import { getHistory } from "@/lib/coach/engine";
import { getDraft } from "@/lib/coach/proposals";
import { AppHeader } from "../nav";
import { Chat } from "../chat";
import { hasDoneSessions } from "../training";
import { hasLocalPlan } from "@/lib/local-plan";

export const metadata = { title: "Coach" };

export default async function CoachPage({ searchParams }: PageProps<"/app/coach">) {
  const user = await requireUser();
  const [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.userId, user.id));
  if (!profile?.onboardedAt) redirect("/onboarding");
  const sp = await searchParams;
  const prefill = typeof sp.q === "string" ? sp.q.slice(0, 1500) : "";
  const [icu, history, draft] = await Promise.all([IntervalsClient.forUser(user.id), getHistory(user.id), getDraft(user.id)]);
  const [hasDone, hasPlan] = await Promise.all([hasDoneSessions(user.id, icu), icu ? true : hasLocalPlan(user.id)]);
  // Fin de l'onboarding : la première semaine est demandée toute seule, si rien n'a encore été demandé au coach.
  const neverAsked = !history.some((m) => m.role === "user" && !m.content.startsWith("["));
  const autoSend = sp.premiere === "1" && neverAsked && !draft ? "Propose-moi ma première semaine."
    : sp.envoyer === "1" && prefill ? prefill : undefined;

  return (
    <div className="flex min-h-full flex-col">
      <AppHeader />
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-3 px-4 py-4">
        {draft && (
          <Link href="/app#proposition" className="flex items-center justify-between gap-3 rounded-[18px] bg-night px-4 py-3 text-white">
            <span className="text-sm"><span className="font-semibold">Une proposition t&apos;attend</span>, {draft.workouts.length} séance{draft.workouts.length > 1 ? "s" : ""} à valider.</span>
            <span className="shrink-0 text-sm font-bold text-peach">Voir</span>
          </Link>
        )}
        <section id="coach" className="h-[calc(100dvh-11.5rem)] min-h-[26rem] md:h-[calc(100dvh-7rem)]">
          <Chat
            initial={history.map((m) => ({ role: m.role as "user" | "assistant", content: m.content }))}
            firstName={profile.firstName}
            connected={Boolean(icu)}
            hasPlan={hasPlan}
            hasDone={hasDone}
            hasDraft={Boolean(draft)}
            beginner={profile.experience === "debutant"}
            noWatch={profile.equipment?.watch !== undefined && profile.equipment.watch !== "montre"}
            prefill={prefill}
            autoSend={autoSend}
          />
        </section>
      </main>
    </div>
  );
}
