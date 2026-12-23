import Link from "next/link";
import Image from "next/image";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2">
      <Image src="/gritgrove-mark.svg" alt="" width={42} height={30} priority />
      <span className="font-brand text-2xl font-extrabold leading-none tracking-tight text-bark">GritGrove</span>
      <span className="ml-1 rounded-full bg-peach px-2 py-0.5 text-xs font-semibold text-bark">bêta</span>
    </Link>
  );
}

export function Footer() {
  return (
    <footer className="mt-auto border-t border-bark/10 px-4 py-8 text-sm text-ink/60">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4">
        <p>GritGrove, version bêta. Les données sont hébergées en France.</p>
        <nav className="flex flex-wrap gap-4">
          <Link href="/faq" className="hover:text-bark">FAQ</Link>
          <Link href="/guides" className="hover:text-bark">Guides</Link>
          <Link href="/mentions-legales" className="hover:text-bark">Mentions légales</Link>
          <Link href="/confidentialite" className="hover:text-bark">Confidentialité</Link>
          <Link href="/cgu" className="hover:text-bark">CGU</Link>
        </nav>
      </div>
    </footer>
  );
}
