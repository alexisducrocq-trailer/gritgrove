import { Logo, Footer } from "./brand";

export function LegalLayout({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-col">
      <header className="mx-auto w-full max-w-3xl px-4 py-5"><Logo /></header>
      <main className="prose-legal mx-auto w-full max-w-3xl flex-1 px-4 pb-16">
        <h1 className="font-display text-3xl font-bold text-forest">{title}</h1>
        <p className="mt-1 text-sm text-ink/50">Dernière mise à jour : {updated}</p>
        {children}
      </main>
      <Footer />
    </div>
  );
}
