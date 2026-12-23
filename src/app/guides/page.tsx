import type { Metadata } from "next";
import Link from "next/link";
import { Logo, Footer } from "@/components/brand";
import { GUIDES } from "@/lib/guides";

const description = "Des guides simples pour récupérer ton historique sportif et bien relier ta montre, Strava et intervals.icu. Lisibles sans compte.";

export const metadata: Metadata = { title: "Guides", description, alternates: { canonical: "/guides" } };

export default function GuidesPage() {
  return (
    <div className="flex min-h-full flex-col">
      <header className="mx-auto w-full max-w-3xl px-4 py-5"><Logo /></header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-16">
        <h1 className="title-cd text-5xl">Guides</h1>
        <p className="mt-3 text-ink/80">Récupérer ton historique, relier ta montre, éviter les doublons : l&apos;essentiel, étape par étape. Pas besoin de compte GritGrove.</p>
        <ul className="mt-8 space-y-4">
          {GUIDES.map((g) => (
            <li key={g.href}>
              <Link href={g.href} className="card block hover:bg-cream">
                <h2 className="title-cd text-2xl text-bark">{g.title}</h2>
                <p className="mt-1.5 text-ink/80">{g.description}</p>
              </Link>
            </li>
          ))}
        </ul>
      </main>
      <Footer />
    </div>
  );
}
