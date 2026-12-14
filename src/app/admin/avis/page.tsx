import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { Logo } from "@/components/brand";
import { isAdmin } from "@/lib/admin";
import { replyTicket, updateTicket } from "../actions";

export const metadata = { title: "Avis et suggestions" };
export const dynamic = "force-dynamic";

const TICKET_STATUS: Record<string, { label: string; cls: string }> = {
  nouveau: { label: "Nouveau", cls: "bg-rust text-white" },
  en_cours: { label: "En cours", cls: "bg-peach text-bark" },
  fait: { label: "Fait", cls: "bg-cream text-bark" },
  ecarte: { label: "Écarté", cls: "bg-line text-muted" },
};
const FILTERS = [["ouverts", "À traiter"], ["nouveau", "Nouveaux"], ["en_cours", "En cours"], ["fait", "Faits"], ["ecarte", "Écartés"], ["tous", "Tous"]] as const;
const SOURCES = [["toutes", "Toutes les sources"], ["testeur", "Testeurs"], ["agent_testeur", "Agent testeur"], ["veille", "Veille"]] as const;
const SOURCE_LABEL: Record<string, string> = { testeur: "Testeur", agent_testeur: "Agent testeur", veille: "Veille" };

const fmtDate = (d: Date | null) => d ? d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" }) : "";

export default async function AvisAdminPage({ searchParams }: PageProps<"/admin/avis">) {
  const me = await requireUser();
  if (!isAdmin(me.email)) notFound();
  const sp = await searchParams;
  const filtre = typeof sp.filtre === "string" && FILTERS.some(([k]) => k === sp.filtre) ? sp.filtre : "ouverts";

  const source = typeof sp.source === "string" && SOURCES.some(([k]) => k === sp.source) ? sp.source : "toutes";
  const byStatus = filtre === "tous" ? undefined
    : filtre === "ouverts" ? sql`${schema.betaFeedback.status} in ('nouveau', 'en_cours')`
      : eq(schema.betaFeedback.status, filtre);
  const where = and(byStatus, source === "toutes" ? undefined : eq(schema.betaFeedback.source, source));
  const qs = (f: string, s: string) => `/admin/avis?filtre=${f}${s === "toutes" ? "" : `&source=${s}`}`;
  const tickets = await db
    .select({
      id: schema.betaFeedback.id, page: schema.betaFeedback.page, message: schema.betaFeedback.message,
      at: schema.betaFeedback.createdAt, status: schema.betaFeedback.status, note: schema.betaFeedback.adminNote,
      reply: schema.betaFeedback.reply, repliedAt: schema.betaFeedback.repliedAt, email: schema.users.email,
      source: schema.betaFeedback.source, screenshot: schema.betaFeedback.screenshot,
    })
    .from(schema.betaFeedback)
    .leftJoin(schema.users, eq(schema.users.id, schema.betaFeedback.userId))
    .where(where)
    .orderBy(desc(schema.betaFeedback.createdAt))
    .limit(200);
  const counts = Object.fromEntries((await db.execute<{ status: string; n: number }>(
    sql`select status, count(*)::int as n from beta_feedback ${source === "toutes" ? sql`` : sql`where source = ${source}`} group by status`)).map((r) => [r.status, r.n]));
  const count = (k: string) => k === "tous" ? Object.values(counts).reduce((a, b) => a + b, 0)
    : k === "ouverts" ? (counts.nouveau ?? 0) + (counts.en_cours ?? 0) : counts[k] ?? 0;
  const flag = (k: string) => (typeof sp[k] === "string" ? sp[k] : "");

  return (
    <div className="min-h-full">
      <header className="mx-auto flex w-full max-w-4xl items-center justify-between px-4 py-5">
        <Logo href="/app" />
        <Link href="/admin" className="text-sm text-ink/60 underline">Tableau de bord</Link>
      </header>
      <main className="mx-auto w-full max-w-4xl space-y-5 px-4 pb-16">
        <h1 className="font-display text-3xl font-bold text-bark">Avis et suggestions</h1>
        <p className="text-sm text-ink/70">
          Chaque avis envoyé depuis l&apos;app arrive ici comme un ticket, ainsi que les suggestions de l&apos;agent testeur et de la veille (sans email, pas de réponse à envoyer). Passe-le en « En cours » quand tu t&apos;en occupes, réponds au testeur quand c&apos;est corrigé,
          ou « Écarté » si tu ne le retiens pas. La note interne n&apos;apparaît pas dans l&apos;app, mais le testeur la retrouve s&apos;il télécharge ses données : reste factuel.
        </p>
        <nav className="flex flex-wrap gap-2 text-sm">
          {FILTERS.map(([k, l]) => (
            <Link key={k} href={qs(k, source)} aria-current={filtre === k ? "page" : undefined}
              className={`rounded-full border px-3 py-1.5 ${filtre === k ? "border-night bg-night text-white" : "border-line bg-white"}`}>
              {l} ({count(k)})
            </Link>
          ))}
        </nav>

        <nav className="flex flex-wrap gap-2 text-sm">
          {SOURCES.map(([k, l]) => (
            <Link key={k} href={qs(filtre, k)} aria-current={source === k ? "page" : undefined}
              className={`rounded-full border px-3 py-1.5 ${source === k ? "border-bark bg-cream font-semibold" : "border-line bg-white"}`}>
              {l}
            </Link>
          ))}
        </nav>

        {tickets.length === 0 && <p className="card text-sm text-ink/60">Aucun avis dans cette liste.</p>}
        {tickets.map((t) => {
          const st = TICKET_STATUS[t.status] ?? TICKET_STATUS.nouveau;
          return (
            <article key={t.id} id={`avis-${t.id}`} className="card space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-ink/60">
                <span className={`rounded-full px-2.5 py-0.5 font-semibold ${st.cls}`}>{st.label}</span>
                {t.source !== "testeur" && <span className="rounded-full bg-night px-2.5 py-0.5 font-semibold text-white">{SOURCE_LABEL[t.source] ?? t.source}</span>}
                <span>{fmtDate(t.at)}</span>{t.email && <span>{t.email}</span>}{t.page && <span>{t.page}</span>}
              </div>
              <p className="whitespace-pre-wrap text-sm">{t.message}</p>
              {t.screenshot && (
                <details>
                  <summary className="cursor-pointer text-sm font-semibold text-rust-dark">Voir la capture d&apos;écran</summary>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={t.screenshot} alt="Capture prise par l'agent sur le compte de démo" className="mt-2 max-h-[32rem] rounded-xl border border-line" />
                </details>
              )}

              <form key={`${t.status}-${t.note ?? ""}`} action={updateTicket} className="grid gap-2 sm:grid-cols-[10rem_1fr_auto] sm:items-end">
                <input type="hidden" name="id" value={t.id} />
                <div>
                  <label className="label" htmlFor={`s-${t.id}`}>Statut</label>
                  <select id={`s-${t.id}`} name="status" defaultValue={t.status} className="input">
                    {Object.entries(TICKET_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor={`n-${t.id}`}>Note interne</label>
                  <input id={`n-${t.id}`} name="note" defaultValue={t.note ?? ""} className="input" placeholder="Ex. corrigé dans la version du 16 déc." />
                </div>
                <button className="rounded-full border border-bark/20 px-4 py-2.5 text-sm font-semibold text-bark hover:bg-cream">Enregistrer</button>
              </form>

              {t.repliedAt && (
                <div className="rounded-xl bg-cream p-3 text-sm">
                  <p className="text-xs text-ink/60">Réponse envoyée le {fmtDate(t.repliedAt)}</p>
                  <p className="mt-1 whitespace-pre-wrap">{t.reply}</p>
                </div>
              )}
              {flag("repondu") === t.id && <p className="text-sm font-semibold text-bark">Réponse envoyée.</p>}
              {flag("echec") === t.id && <p className="text-sm text-rust-dark">L&apos;email n&apos;est pas parti. Réessaie dans un instant.</p>}
              {t.email && <details open={flag("erreur") === t.id}>
                <summary className="cursor-pointer text-sm font-semibold text-rust-dark">{t.repliedAt ? "Répondre à nouveau" : "Répondre au testeur par email"}</summary>
                <form action={replyTicket} className="mt-3 space-y-3">
                  <input type="hidden" name="id" value={t.id} />
                  <textarea name="reply" required minLength={3} className="input min-h-28"
                    placeholder="Ex. Merci pour ton retour : c'est corrigé, le chiffre « Fraîcheur » est maintenant expliqué sous le graphique." />
                  {flag("erreur") === t.id && <p className="text-sm text-rust-dark">Écris quelques mots avant d&apos;envoyer.</p>}
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" name="close" value="1" defaultChecked /> Passer l&apos;avis en « Fait » après l&apos;envoi
                  </label>
                  <p className="text-xs text-ink/55">Le testeur reçoit ta réponse avec son message d&apos;origine. S&apos;il répond, ça arrive dans ta boîte mail.</p>
                  <button className="btn-primary">Envoyer la réponse</button>
                </form>
              </details>}
            </article>
          );
        })}
      </main>
    </div>
  );
}
