import Link from "next/link";
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-full max-w-md flex-col items-center justify-center px-4 py-20 text-center">
      <p className="font-display text-6xl text-rust">404</p>
      <p className="mt-2 text-ink/70">Cette page n&apos;existe pas, ou plus.</p>
      <Link href="/" className="btn-primary mt-6">Retour à l&apos;accueil</Link>
    </main>
  );
}
