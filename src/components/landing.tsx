import Link from "next/link";
import { Logo, Footer } from "@/components/brand";
import { getCurrentUser } from "@/lib/auth";
import { CoachAvatar } from "@/components/avatar";

export const RACE_DATE = "2027-04-04";

function weeksUntilRace() {
  const today = new Date(new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }));
  return Math.max(0, Math.floor((Date.parse(RACE_DATE) - today.getTime()) / (7 * 86400_000)));
}

export type Parcours = "paris" | "general";

export async function Landing({ parcours }: { parcours: Parcours }) {
  const user = await getCurrentUser();
  const weeks = weeksUntilRace();
  const paris = parcours === "paris";
  const cta = user ? { href: "/app", label: "Ouvrir mon coach" }
    : { href: `/connexion?parcours=${parcours}`, label: paris ? "Commencer ma préparation" : "Créer mon programme" };

  return (
    <div className="flex min-h-full flex-col">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-5">
        <Logo />
        <Link href={user ? "/app" : "/connexion"} className="text-sm font-semibold text-bark hover:underline">
          {user ? "Mon espace" : "Se connecter"}
        </Link>
      </header>

      <main className="flex-1">
        <section className="mx-auto grid max-w-5xl items-center gap-10 px-4 pt-8 pb-16 md:grid-cols-[3fr_2fr] md:pt-16">
          <div>
            <p className="mb-4 inline-block rounded-full bg-cream px-3 py-1 text-sm font-semibold text-rust-dark">
              {paris ? `Marathon de Paris, dimanche 4 avril 2027 : plus que ${weeks} semaines` : "Course, trail, vélo, triathlon, natation"}
            </p>
            <h1 className="font-display text-4xl font-bold leading-tight text-bark md:text-6xl">
              {paris ? "Ton premier marathon, préparé pas à pas." : "Ton coach d'endurance, à ton rythme."}
            </h1>
            <p className="mt-6 text-lg text-ink/80">
              {paris ? "" : "Que tu débutes ou que tu prépares une course, "}GritGrove, c&apos;est un coach qui part de ce que tu fais déjà, tient compte de tes horaires et de ton matériel, et te propose
              chaque semaine des séances adaptées. Tu les commentes, tu valides, elles arrivent sur ta montre.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link href={cta.href} className="btn-primary text-lg">{cta.label}</Link>
              <span className="text-sm text-ink/60">Gratuit pendant la bêta. Trois questions et c&apos;est parti.</span>
            </div>
          </div>
          <div className="card hidden space-y-3 md:block">
            <div className="flex items-start gap-2">
              <CoachAvatar size={32} />
              <p className="rounded-2xl rounded-tl-sm bg-cream px-4 py-2.5 text-sm">
                Tu cours deux fois par semaine depuis septembre, c&apos;est une bonne base. Je te propose trois sorties cette semaine, dont une
                plus longue dimanche, toutes à un rythme où tu peux parler.
              </p>
            </div>
            <div className="flex justify-end">
              <p className="rounded-2xl rounded-tr-sm bg-bark px-4 py-2.5 text-sm text-white">Mardi je finis tard, on peut décaler ?</p>
            </div>
            <div className="flex items-start gap-2">
              <CoachAvatar size={32} />
              <p className="rounded-2xl rounded-tl-sm bg-cream px-4 py-2.5 text-sm">
                Pas de souci, je passe la séance de mardi à mercredi et je raccourcis celle de jeudi. Tu valides ?
              </p>
            </div>
          </div>
        </section>

        <section className="bg-bark py-16 text-white">
          <div className="mx-auto grid max-w-5xl gap-8 px-4 md:grid-cols-3">
            <div>
              <h2 className="font-display text-2xl text-peach">Il part de ta réalité</h2>
              <p className="mt-2 text-white/85">
                Ce que tu as couru ces dernières semaines, ton sommeil, ta forme : le plan se cale sur ton niveau du moment, pas sur un programme
                générique. Si ton objectif est trop ambitieux, il te le dit franchement et te propose un objectif atteignable.
              </p>
            </div>
            <div>
              <h2 className="font-display text-2xl text-peach">Tu gardes la main</h2>
              <p className="mt-2 text-white/85">
                Le coach propose, tu décides. Une séance ne te va pas ? Dis-le-lui, il ajuste. Rien ne part sur ta montre sans ta validation, et tu
                peux tout modifier en cours de route.
              </p>
            </div>
            <div>
              <h2 className="font-display text-2xl text-peach">Il s&apos;adapte à ta vie</h2>
              <p className="mt-2 text-white/85">
                Horaires de travail, séances régulières, pas de côtes près de chez toi, home trainer ou pas : dis-le une fois, il s&apos;en souvient.
                Une réunion qui déborde ? Préviens-le, il réorganise la semaine.
              </p>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-4 py-16">
          <h2 className="font-display text-3xl font-bold text-bark">Comment ça marche</h2>
          <ol className="mt-8 grid gap-6 md:grid-cols-3">
            <li className="card">
              <p className="font-display text-4xl text-rust">1</p>
              <h3 className="mt-2 font-semibold">Crée ton compte</h3>
              <p className="mt-1 text-ink/75">Un email suffit, pas de mot de passe. Puis trois questions : ton objectif, ton niveau et ton temps libre, ton matériel.</p>
            </li>
            <li className="card">
              <p className="font-display text-4xl text-rust">2</p>
              <h3 className="mt-2 font-semibold">Relie intervals.icu</h3>
              <p className="mt-1 text-ink/75">
                Ce service gratuit récupère les séances de ta montre (Garmin, Coros, Suunto, Polar) ou de Strava sur ton téléphone. On te guide
                pas à pas si tu n&apos;as pas encore de compte.
              </p>
            </li>
            <li className="card">
              <p className="font-display text-4xl text-rust">3</p>
              <h3 className="mt-2 font-semibold">Valide tes séances</h3>
              <p className="mt-1 text-ink/75">Le coach te propose ta semaine à venir. Tu commentes, tu valides, et c&apos;est sur ta montre.</p>
            </li>
          </ol>
        </section>

        <section className="mx-auto max-w-5xl px-4 pb-16">
          <div className="card flex flex-col gap-4 bg-cream md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="font-display text-2xl text-bark">Besoin d&apos;un humain de temps en temps ?</h2>
              <p className="mt-1 max-w-2xl text-ink/80">
                Alexis, traileur et créateur de GritGrove, peut échanger avec toi sur ta préparation. La demande se fait en un clic depuis l&apos;app.
              </p>
            </div>
            <Link href={cta.href} className="btn-bark shrink-0">{cta.label}</Link>
          </div>
          <p className="mt-8 text-xs text-ink/50">
            {paris
              ? "Pas seulement pour le marathon : course sur route, trail, vélo, triathlon, natation, du premier footing au record personnel. GritGrove est un projet indépendant, sans lien avec l'organisation du Marathon de Paris. Il ne remplace pas un avis médical."
              : "GritGrove est un projet indépendant. Il ne remplace pas un avis médical."}
          </p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
