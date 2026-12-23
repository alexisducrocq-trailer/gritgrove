import Link from "next/link";
import { Logo, Footer } from "./brand";
import { PrintOpenAll } from "./print-open-all";
import { PrintButton } from "@/app/app/zones/print-button";

/** Mise en page des guides publics : lisible sur téléphone et imprimable en A4 portrait. */
export function GuideLayout({ title, intro, updated, children }: { title: string; intro: string; updated: string; children: React.ReactNode }) {
  const date = new Date(`${updated}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return (
    <div className="guide-doc flex min-h-full flex-col">
      <header className="mx-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-5 print:px-0 print:pt-0 print:pb-3">
        <Logo />
        <nav className="flex items-center gap-4 text-sm print:hidden">
          <Link href="/guides" className="font-semibold underline">Tous les guides</Link>
          <PrintButton />
          <PrintOpenAll />
        </nav>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-16 print:p-0">
        <h1 className="title-cd text-balance text-4xl sm:text-5xl print:text-4xl">{title}</h1>
        <p className="mt-3 leading-relaxed text-ink/80 print:mt-2 print:text-[13px]">{intro}</p>
        <div className="mt-8 space-y-8 print:mt-4 print:space-y-4">{children}</div>
        <p className="mt-8 text-xs leading-relaxed text-muted print:mt-4 print:text-[10px]">
          Guide vérifié le {date}, à retrouver sur gritgrove.fr/guides. GritGrove est un projet indépendant, sans lien avec Strava, Garmin ou
          intervals.icu. Ces services peuvent modifier leurs écrans et leurs tarifs.
        </p>
        <aside className="mt-8 rounded-[22px] bg-cream p-6 print:hidden">
          <h2 className="title-cd text-3xl">Et ensuite ?</h2>
          <p className="mt-2 text-ink/80">GritGrove est un coach d&apos;endurance qui part de tes séances pour te proposer ta semaine. Il est gratuit pendant la bêta.</p>
          <Link href="/" className="btn-primary mt-4">Découvrir GritGrove</Link>
        </aside>
      </main>
      <div className="mt-auto print:hidden"><Footer /></div>
    </div>
  );
}

export function GuideSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="break-inside-avoid">
      <h2 className="title-cd text-3xl text-bark print:text-2xl">{title}</h2>
      <div className="mt-3 space-y-3 leading-relaxed text-ink/85 print:mt-1.5 print:space-y-1.5 print:text-[12px] print:leading-snug">{children}</div>
    </section>
  );
}

export function GuideSteps({ children }: { children: React.ReactNode }) {
  return <ol className="space-y-3 [counter-reset:etape] print:space-y-1.5">{children}</ol>;
}

export function GuideStep({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex gap-3 [counter-increment:etape] before:flex before:h-7 before:w-7 before:shrink-0 before:items-center before:justify-center before:rounded-full before:bg-rust before:text-sm before:font-bold before:text-white before:content-[counter(etape)] print:before:h-5 print:before:w-5 print:before:text-[11px]">
      <div>{children}</div>
    </li>
  );
}

/** Libellé exact d'un bouton ou d'un menu d'un autre service. */
export function Ui({ children }: { children: React.ReactNode }) {
  return <span className="whitespace-nowrap rounded-md border border-line bg-white px-1.5 py-0.5 text-[0.92em] font-semibold text-ink">{children}</span>;
}
