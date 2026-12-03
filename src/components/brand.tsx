import Link from "next/link";
import Image from "next/image";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2">
      <Image src="/gritgrove-icon.svg" alt="" width={32} height={32} priority />
      <span className="font-display text-2xl font-bold leading-none">
        <span className="text-forest">Grit</span><span className="text-rust">Grove</span>
      </span>
      <span className="ml-1 rounded-full bg-anis px-2 py-0.5 text-xs font-semibold text-forest">bêta</span>
    </Link>
  );
}

export function Footer() {
  return (
    <footer className="mt-auto border-t border-forest/10 px-4 py-8 text-sm text-ink/60">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4">
        <p>GritGrove, version bêta. Les données sont hébergées en France.</p>
        <nav className="flex flex-wrap gap-4">
          <Link href="/mentions-legales" className="hover:text-forest">Mentions légales</Link>
          <Link href="/confidentialite" className="hover:text-forest">Confidentialité</Link>
          <Link href="/cgu" className="hover:text-forest">CGU</Link>
        </nav>
      </div>
    </footer>
  );
}
