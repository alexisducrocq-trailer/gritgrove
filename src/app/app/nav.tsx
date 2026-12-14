"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/brand";

const LINKS = [
  { href: "/app", label: "Mon coach" },
  { href: "/app/zones", label: "Mes zones" },
  { href: "/app/coach-humain", label: "Échanger avec Alexis" },
  { href: "/app/avis", label: "Donner mon avis" },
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
    const active = path === href;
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
          <nav className="hidden items-center gap-1 text-sm font-medium md:flex">
            {LINKS.map((l) => (
              <Link key={l.href} href={l.href} aria-current={path === l.href ? "page" : undefined}
                className={`whitespace-nowrap rounded-full px-3 py-2 ${path === l.href ? "bg-night text-white" : "hover:bg-white"}`}>{l.label}</Link>
            ))}
          </nav>
          <Link href="/app/avis" className="rounded-full border border-line bg-white px-3 py-1.5 text-xs font-semibold md:hidden">Ton avis</Link>
        </div>
      </header>

      <nav aria-label="Navigation principale"
        className="fixed inset-x-3 bottom-3 z-40 grid h-16 grid-cols-5 items-center rounded-full bg-night shadow-lg md:hidden"
        style={{ marginBottom: "env(safe-area-inset-bottom)" }}>
        {tab("/app", "Accueil", "M3 11l9-7 9 7v9H3z")}
        <Link href="/app#plan" className="flex flex-col items-center gap-0.5 text-[10px] font-semibold text-white/65">
          <Icon d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 10h18M8 3v4M16 3v4" />Plan
        </Link>
        <Link href="/app#coach" aria-label="Parler au coach"
          className="-mt-7 flex h-15 w-15 items-center justify-center justify-self-center rounded-full border-4 border-paper bg-cream">
          <Image src="/gritgrove-mark.svg" alt="" width={36} height={26} />
        </Link>
        {tab("/app/coach-humain", "Alexis", "M4 5h16v11H9l-5 4z")}
        {tab("/app/reglages", "Réglages", "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0-1.2-2.9H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 2.9-1.2V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z")}
      </nav>
      {/* Réserve la place de la barre d'onglets en bas de page sur téléphone. */}
      <div aria-hidden="true" className="order-last h-24 md:hidden" />
    </>
  );
}
