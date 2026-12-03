import Link from "next/link";
import { Logo } from "@/components/brand";

export function AppHeader() {
  return (
    <header className="border-b border-forest/10 bg-white">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <Logo href="/app" />
        <nav className="flex items-center gap-1 text-sm font-medium">
          <Link href="/app" className="rounded-lg px-3 py-2 hover:bg-cream">Mon coach</Link>
          <Link href="/app/coach-humain" className="rounded-lg px-3 py-2 hover:bg-cream">Échanger avec Alexis</Link>
          <Link href="/app/reglages" className="rounded-lg px-3 py-2 hover:bg-cream">Réglages</Link>
        </nav>
      </div>
    </header>
  );
}
