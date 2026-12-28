import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { Logo } from "@/components/brand";
import { isAdmin } from "@/lib/admin";
import { inviteMail, inviteRecipients, inviteSkipped } from "@/lib/relance-intervals";
import { sendInvites, testIntervalsInvite } from "../actions";
import { SendButton } from "./send-button";

export const metadata = { title: "Relance intervals.icu" };
export const dynamic = "force-dynamic";

const s = (n: number) => (n > 1 ? "s" : "");

export default async function RelancePage({ searchParams }: PageProps<"/admin/relance">) {
  const me = await requireUser();
  if (!isAdmin(me.email)) notFound();
  const sp = await searchParams;
  const [recipients, skipped] = await Promise.all([inviteRecipients(), inviteSkipped()]);
  const mail = inviteMail();
  const n = recipients.length;
  const sent = typeof sp.envoyes === "string" ? Number(sp.envoyes) || 0 : null;
  const failed = Number(sp.echecs) || 0;

  return (
    <div className="min-h-full">
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between px-4 py-5">
        <Logo href="/app" />
        <Link href="/admin" className="text-sm text-ink/60 underline">Tableau de bord</Link>
      </header>
      <main className="mx-auto w-full max-w-3xl space-y-6 px-4 pb-16">
        <div>
          <h1 className="font-display text-3xl font-bold text-bark">Relancer les inscrits sans intervals.icu</h1>
          <p className="mt-2 text-ink/75">Chaque personne reçoit son propre email, une seule fois. Personne ne voit l&apos;adresse des autres, et les réponses arrivent dans ta boîte mail.</p>
        </div>

        {sent != null && (
          <p role="status" className="card bg-cream text-sm">
            {sent} email{s(sent)} envoyé{s(sent)}.{failed > 0 && ` ${failed} envoi${s(failed)} en échec : ces personnes restent dans la liste, tu peux réessayer.`}
          </p>
        )}
        {sp.essai === "ok" && <p role="status" className="card bg-cream text-sm">Essai envoyé à {me.email}.</p>}
        {sp.essai === "echec" && <p role="alert" className="card bg-cream text-sm">L&apos;essai n&apos;est pas parti. Réessaie dans un instant.</p>}

        <section className="card">
          <h2 className="font-display text-lg text-bark">{n ? `${n} destinataire${s(n)}` : "Personne à relancer"}</h2>
          <ul className="mt-2 space-y-1 text-sm">{recipients.map((r) => <li key={r.id}>{r.email}</li>)}</ul>
          <div className="mt-4 flex flex-wrap gap-3">
            {n > 0 && <form action={sendInvites}><SendButton label={`Envoyer à ${n} personne${s(n)}`} /></form>}
            <form action={testIntervalsInvite}><SendButton label="M'envoyer un essai" className="btn-ghost" /></form>
          </div>
        </section>

        <section className="card">
          <h2 className="font-display text-lg text-bark">L&apos;email</h2>
          <p className="mt-2 text-sm"><span className="text-ink/60">Objet : </span>{mail.subject}</p>
          <p className="mt-3 whitespace-pre-wrap text-sm text-ink/85">{mail.text}</p>
        </section>

        {skipped.length > 0 && (
          <section className="card">
            <h2 className="font-display text-lg text-bark">Sans intervals.icu, mais pas relancés</h2>
            <ul className="mt-2 space-y-1 text-sm">{skipped.map((r) => <li key={r.email}>{r.email} <span className="text-ink/60">({r.reason})</span></li>)}</ul>
          </section>
        )}
      </main>
    </div>
  );
}
