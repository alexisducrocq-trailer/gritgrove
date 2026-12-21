"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/brand";

const LINKS = [
  { href: "/app", label: "Mon coach" },
  { href: "/app/plan", label: "Plan" },
  { href: "/app/progres", label: "Progrès" },
  { href: "/app/zones", label: "Mes zones" },
  { href: "/app/coach-humain", label: "Coach humain" },
  { href: "/app/reglages", label: "Réglages" },
];

function Icon({ d }: { d: string }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/** En-tête : liens en haut sur grand écran, barre d'onglets en bas sur téléphone. */
export function AppHeader() {
  const path = usePathname();
  const tab = (href: string, label: string, d: string) => {
    const active = path === href || (href === "/app/progres" && path === "/app/bilan") || (href === "/app/reglages" && ["/app/zones", "/app/coach-humain", "/app/avis"].includes(path));
    return (
      <Link href={href} aria-current={active ? "page" : undefined}
        className={`flex flex-col items-center gap-0.5 text-[10px] font-semibold ${active ? "text-peach" : "text-white/65"}`}>
        <Icon d={d} />{label}
      </Link>
    );
  };

  return (
    <>
      <header className="border-b border-line bg-paper/90 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Logo href="/app" />
          <nav className="ml-auto hidden items-center gap-1 text-sm font-medium md:flex">
            {LINKS.map((l) => (
              <Link key={l.href} href={l.href} aria-current={path === l.href ? "page" : undefined}
                className={`whitespace-nowrap rounded-full px-3 py-2 ${path === l.href ? "bg-night text-white" : "hover:bg-white"}`}>{l.label}</Link>
            ))}
          </nav>
          <Link href="/app/avis" className="rounded-full border border-line bg-white px-3 py-1.5 text-xs font-semibold">Ton avis</Link>
        </div>
      </header>

      <nav aria-label="Navigation principale"
        className="fixed inset-x-3 bottom-3 z-40 grid h-16 grid-cols-5 items-center rounded-full bg-night shadow-lg md:hidden"
        style={{ marginBottom: "env(safe-area-inset-bottom)" }}>
        {tab("/app", "Accueil", "M3 11l9-7 9 7v9H3z")}
        {tab("/app/plan", "Plan", "M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 10h18M8 3v4M16 3v4")}
        <Link href="/app/coach" aria-label="Parler au coach" aria-current={path === "/app/coach" ? "page" : undefined}
          className="-mt-7 flex h-15 w-15 items-center justify-center justify-self-center rounded-full border-4 border-paper bg-cream">
          <Image src="/gritgrove-mark.svg" alt="" width={36} height={26} />
        </Link>
        {tab("/app/progres", "Progrès", "M4 19V9M10 19V5M16 19v-7M22 19H2")}
        {tab("/app/reglages", "Moi", "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-4 4-6 8-6s7 2 8 6")}
      </nav>
      {/* Réserve la place de la barre d'onglets en bas de page sur téléphone. */}
      <div aria-hidden="true" className="order-last h-24 md:hidden" />
    </>
  );
}
