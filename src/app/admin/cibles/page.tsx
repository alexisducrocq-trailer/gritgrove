import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { Logo } from "@/components/brand";
import { isAdmin } from "@/lib/admin";
import { plannedIssues } from "@/lib/planned-targets";
import { fixPlannedTargets } from "../actions";
import { SendButton } from "../relance/send-button";

export const metadata = { title: "Watts des séances à venir" };
export const dynamic = "force-dynamic";

const s = (n: number) => (n > 1 ? "s" : "");
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

export default async function CiblesPage({ searchParams }: PageProps<"/admin/cibles">) {
  const me = await requireUser();
  if (!isAdmin(me.email)) notFound();
  const sp = await searchParams;
  const { issues, unread } = await plannedIssues();
  const fixable = issues.filter((i) => i.fixable).length;
  const fixed = typeof sp.corrigees === "string" ? Number(sp.corrigees) || 0 : null;
  const failed = Number(sp.echecs) || 0;

  return (
    <div className="min-h-full">
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between px-4 py-5">
        <Logo href="/app" />
        <Link href="/admin" className="text-sm text-ink/60 underline">Tableau de bord</Link>
      </header>
      <main className="mx-auto w-full max-w-3xl space-y-6 px-4 pb-16">
        <div>
          <h1 className="font-display text-3xl font-bold text-bark">Watts des séances à venir</h1>
          <p className="mt-2 text-ink/75">Quand un bloc contient deux cibles, intervals.icu garde la dernière et le compteur affiche de mauvais watts. La correction laisse une seule cible par bloc et déplace les autres repères dans la description. Les séances déjà faites et celles créées par l&apos;athlète ne sont pas touchées.</p>
        </div>

        {fixed != null && (
          <p role="status" className="card bg-cream text-sm">
            {fixed} séance{s(fixed)} corrigée{s(fixed)}.{failed > 0 && ` ${failed} échec${s(failed)} : tu peux réessayer.`}
          </p>
        )}

        <section className="card">
          <h2 className="font-display text-lg text-bark">{issues.length ? `${issues.length} séance${s(issues.length)} concernée${s(issues.length)}` : "Aucune séance concernée"}</h2>
          <ul className="mt-2 space-y-3 text-sm">
            {issues.map((i, n) => (
              <li key={n}>
                <span className="font-semibold">{i.name}</span>, {day(i.date)} <span className="text-ink/60">({i.email})</span>
                {!i.fixable && <span className="block text-rust-dark">Les watts relus diffèrent du texte, sans deuxième cible visible : à regarder à la main.</span>}
                {i.steps.map((l, k) => <span key={k} className="block text-ink/70">{l}</span>)}
              </li>
            ))}
          </ul>
          {fixable > 0 && <form action={fixPlannedTargets} className="mt-4"><SendButton label={`Corriger ${fixable} séance${s(fixable)}`} /></form>}
        </section>

        {unread.length > 0 && (
          <section className="card">
            <h2 className="font-display text-lg text-bark">Calendriers non lus</h2>
            <p className="mt-1 text-sm text-ink/70">intervals.icu n&apos;a pas répondu, ou la connexion a expiré.</p>
            <ul className="mt-2 space-y-1 text-sm">{unread.map((e) => <li key={e}>{e}</li>)}</ul>
          </section>
        )}
      </main>
    </div>
  );
}
