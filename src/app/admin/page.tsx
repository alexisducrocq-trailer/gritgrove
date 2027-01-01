import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { Logo } from "@/components/brand";
import { isAdmin } from "@/lib/admin";
import { setBlocked } from "./actions";
import { DISAPPOINTMENT } from "@/lib/survey";

export const metadata = { title: "Tableau de bord" };
const SOURCE_LABEL: Record<string, string> = { agent_testeur: "Agent testeur", veille: "Veille" };

export const dynamic = "force-dynamic";

const fmtDate = (d: Date | string | null) => d ? new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "Europe/Paris" }) : "";
const weekAgoMs = () => Date.now() - 7 * 86400_000;
const usd = (micro: number) => `${(micro / 1e6).toFixed(2)} $`;

export default async function AdminPage() {
  const me = await requireUser();
  if (!isAdmin(me.email)) notFound();

  // Une ligne par compte, avec ses compteurs d'usage (pas de contenu de conversation ni de donnée de santé).
  const rows = await db.execute<{
    id: string; blocked_at: string | null; msgs24: number; email: string; created_at: string; last_active_at: string; source: string | null; onboarded: boolean; intervals: boolean;
    msgs: number; msgs7: number; accepted: number; feedback: number; spend: number;
  }>(sql`
    select u.id, u.blocked_at, u.email, u.created_at, u.last_active_at, p.source,
      (p.onboarded_at is not null) as onboarded,
      exists(select 1 from intervals_connections c where c.user_id = u.id and c.status = 'ok') as intervals,
      (select count(*)::int from messages m where m.user_id = u.id and m.role = 'user' and m.content not like '[%') as msgs,
      (select count(*)::int from messages m where m.user_id = u.id and m.role = 'user' and m.content not like '[%' and m.created_at > now() - interval '7 days') as msgs7,
      (select count(*)::int from messages m where m.user_id = u.id and m.role = 'user' and m.created_at > now() - interval '1 day') as msgs24,
      (select count(*)::int from plan_proposals pp where pp.user_id = u.id and pp.status = 'accepted') as accepted,
      (select count(*)::int from session_feedback f where f.user_id = u.id and not f.skipped) as feedback,
      (select coalesce(sum(a.cost_micro_usd), 0)::bigint from ai_usage a where a.user_id = u.id and a.paid_by = 'app') as spend
    from users u left join profiles p on p.user_id = u.id
    order by u.last_active_at desc`);
  const users = [...rows];
  const weekAgo = weekAgoMs();
  const kpi = {
    comptes: users.length,
    onboardes: users.filter((u) => u.onboarded).length,
    relies: users.filter((u) => u.intervals).length,
    actifs7: users.filter((u) => Date.parse(u.last_active_at) > weekAgo).length,
    messages7: users.reduce((a, u) => a + u.msgs7, 0),
    valides: users.reduce((a, u) => a + u.accepted, 0),
    depense: users.reduce((a, u) => a + Number(u.spend), 0),
  };
  const avis = await db.select({ id: schema.betaFeedback.id, page: schema.betaFeedback.page, message: schema.betaFeedback.message, at: schema.betaFeedback.createdAt, email: schema.users.email, status: schema.betaFeedback.status, source: schema.betaFeedback.source })
    .from(schema.betaFeedback).leftJoin(schema.users, sql`${schema.users.id} = ${schema.betaFeedback.userId}`)
    .where(sql`${schema.betaFeedback.status} in ('nouveau', 'en_cours')`)
    .orderBy(desc(schema.betaFeedback.createdAt)).limit(8);
  const [{ ouverts, nouveaux }] = [...await db.execute<{ ouverts: number; nouveaux: number }>(sql`
    select count(*) filter (where status in ('nouveau', 'en_cours'))::int as ouverts, count(*) filter (where status = 'nouveau')::int as nouveaux from beta_feedback`)];
  const sondage = await db.select({ d: schema.surveyResponses.disappointment, helps: schema.surveyResponses.helps, missing: schema.surveyResponses.missing, at: schema.surveyResponses.answeredAt, email: schema.users.email })
    .from(schema.surveyResponses).innerJoin(schema.users, sql`${schema.users.id} = ${schema.surveyResponses.userId}`)
    .where(sql`${schema.surveyResponses.disappointment} is not null`)
    .orderBy(desc(schema.surveyResponses.answeredAt)).limit(50);
  const tresDecus = sondage.filter((r) => r.d === "tres").length;
  const demandes = await db.select({ message: schema.coachContactRequests.message, at: schema.coachContactRequests.createdAt, email: schema.users.email })
    .from(schema.coachContactRequests).innerJoin(schema.users, sql`${schema.users.id} = ${schema.coachContactRequests.userId}`)
    .orderBy(desc(schema.coachContactRequests.createdAt)).limit(30);

  const tiles: [string, string | number, string][] = [
    ["Comptes", kpi.comptes, "inscrits au total"],
    ["Profil rempli", kpi.onboardes, "onboarding terminé"],
    ["intervals.icu relié", kpi.relies, "connexion active"],
    ["Actifs 7 jours", kpi.actifs7, "venus dans l'app"],
    ["Messages 7 jours", kpi.messages7, "envoyés au coach"],
    ["Semaines validées", kpi.valides, "propositions acceptées"],
    ["Coût IA offert", usd(kpi.depense), "payé par toi, total"],
  ];

  return (
    <div className="min-h-full">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-5"><Logo href="/app" /><span className="text-sm text-ink/60">Tableau de bord</span></header>
      <main className="mx-auto w-full max-w-6xl space-y-6 px-4 pb-16">
        <h1 className="font-display text-3xl font-bold text-bark">Est-ce que ça prend ?</h1>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {tiles.map(([l, v, h]) => (
            <div key={l} className="card p-4"><p className="text-xs text-ink/60">{l}</p><p className="font-display text-2xl text-bark">{v}</p><p className="text-xs text-ink/50">{h}</p></div>
          ))}
        </div>

        <p className="text-sm"><Link href="/admin/relance" className="font-semibold text-rust-dark underline">Relancer les inscrits sans intervals.icu</Link></p>
        <p className="text-sm"><Link href="/admin/cibles" className="font-semibold text-rust-dark underline">Vérifier les watts des séances à venir</Link></p>

        <section className="card overflow-x-auto p-0">
          <h2 className="px-5 pt-4 font-display text-lg text-bark">Testeurs</h2>
          <table className="mt-2 w-full min-w-[820px] text-sm">
            <thead className="text-left text-xs text-ink/60">
              <tr>{["Email", "Parcours", "Inscrit", "Dernière visite", "intervals", "Messages (7 j)", "Semaines validées", "Ressentis", "Coût IA", "Accès"].map((h) => <th key={h} className="px-5 py-2 font-medium">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-bark/5">
              {users.map((u) => (
                <tr key={u.id} className={u.blocked_at ? "bg-peach/20" : undefined}>
                  <td className="px-5 py-2">{u.email}</td>
                  <td className="px-5 py-2">{u.source === "paris" ? "Paris" : u.source === "general" ? "Général" : ""}</td>
                  <td className="px-5 py-2">{fmtDate(u.created_at)}</td>
                  <td className="px-5 py-2">{fmtDate(u.last_active_at)}</td>
                  <td className="px-5 py-2">{u.intervals ? "oui" : u.onboarded ? "non" : "profil à finir"}</td>
                  <td className="px-5 py-2">{u.msgs} ({u.msgs7}){u.msgs24 >= 20 && <span className="ml-1 text-xs text-rust">{u.msgs24} en 24 h</span>}</td>
                  <td className="px-5 py-2">{u.accepted}</td>
                  <td className="px-5 py-2">{u.feedback}</td>
                  <td className="px-5 py-2">{usd(Number(u.spend))}</td>
                  <td className="px-5 py-2">
                    {u.id === me.id ? <span className="text-xs text-ink/50">toi</span> : (
                      <form action={setBlocked} className="flex items-center gap-2">
                        <input type="hidden" name="userId" value={u.id} />
                        <input type="hidden" name="block" value={u.blocked_at ? "0" : "1"} />
                        {u.blocked_at && <span className="text-xs text-rust">bloqué</span>}
                        <button type="submit" className="rounded-full border border-bark/20 px-3 py-1 text-xs text-bark hover:bg-cream">{u.blocked_at ? "Débloquer" : "Bloquer"}</button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="card">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg text-bark">Avis à traiter ({ouverts}{nouveaux ? `, dont ${nouveaux} nouveaux` : ""})</h2>
              <Link href="/admin/avis" className="text-sm font-semibold text-rust-dark underline">Tous les avis</Link>
            </div>
            {avis.length ? avis.map((a) => (
              <Link key={a.id} href={`/admin/avis#avis-${a.id}`} className="block border-b border-bark/5 py-3 text-sm last:border-0 hover:bg-cream/40">
                <p className="text-xs text-ink/55">{a.status === "nouveau" ? "Nouveau" : "En cours"}, {fmtDate(a.at)}, {a.email ?? SOURCE_LABEL[a.source] ?? a.source}{a.page ? `, ${a.page}` : ""}</p>
                <p className="mt-1 line-clamp-3 whitespace-pre-wrap">{a.message}</p>
              </Link>
            )) : <p className="mt-2 text-sm text-ink/60">Rien à traiter.</p>}
          </section>
          <section className="card">
            <h2 className="font-display text-lg text-bark">Demandes « Échanger avec Alexis »</h2>
            {demandes.length ? demandes.map((d, i) => (
              <div key={i} className="border-b border-bark/5 py-3 text-sm last:border-0">
                <p className="text-xs text-ink/55">{fmtDate(d.at)}, {d.email}</p>
                <p className="mt-1 whitespace-pre-wrap">{d.message}</p>
              </div>
            )) : <p className="mt-2 text-sm text-ink/60">Pas encore de demande.</p>}
          </section>
        </div>

        <section className="card">
          <h2 className="font-display text-lg text-bark">Questionnaire des deux semaines</h2>
          <p className="mt-1 text-sm text-ink/70">
            {sondage.length
              ? <>{tresDecus} testeur{tresDecus > 1 ? "s" : ""} sur {sondage.length} serai{tresDecus > 1 ? "ent" : "t"} très déçu{tresDecus > 1 ? "s" : ""} si GritGrove disparaissait ({Math.round((100 * tresDecus) / sondage.length)} %). Repère courant : au-delà de 40 %, le produit répond à un vrai besoin.</>
              : "Proposé dans l'app 14 jours après l'inscription. Pas encore de réponse."}
          </p>
          {sondage.map((r, i) => (
            <div key={i} className="border-b border-bark/5 py-3 text-sm last:border-0">
              <p className="text-xs text-ink/55">{fmtDate(r.at)}, {r.email}, {DISAPPOINTMENT[r.d ?? ""] ?? ""}</p>
              {r.helps && <p className="mt-1"><span className="text-ink/55">Ce qui aide : </span>{r.helps}</p>}
              {r.missing && <p className="mt-1"><span className="text-ink/55">Ce qui freine : </span>{r.missing}</p>}
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
