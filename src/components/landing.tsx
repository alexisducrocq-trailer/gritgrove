import Link from "next/link";
import { Logo, Footer } from "@/components/brand";
import { getCurrentUser } from "@/lib/auth";
import Image from "next/image";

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
    : { href: `/inscription?parcours=${parcours}`, label: paris ? "Commencer ma préparation" : "Créer mon programme" };

  const steps = [
    { n: "01", t: "Aujourd'hui", d: "Ta séance du jour, ton objectif et ta forme, résumés en une phrase. Pas besoin d'être expert pour comprendre où tu en es." },
    { n: "02", t: "Ton coach", d: "Tu lui écris comme à un coach. Une réunion qui déborde, des jambes lourdes : il réorganise ta semaine et s'en souvient." },
    { n: "03", t: "Ton plan", d: "Semaine par semaine jusqu'au jour J, avec des semaines plus légères pour récupérer. Rien ne part sur ta montre sans ta validation." },
    { n: "04", t: "Tes progrès", d: "Ta régularité, ton volume et ta condition qui monte : tu vois le chemin parcouru." },
  ];

  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-30 px-3 pt-3">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between rounded-full border border-line bg-white/90 py-1.5 pr-1.5 pl-4 backdrop-blur">
          <Logo />
          <div className="flex items-center gap-2">
            {!user && <Link href="/connexion" className="hidden px-3 text-sm font-semibold sm:inline">Se connecter</Link>}
            <Link href={user ? "/app" : `/inscription?parcours=${parcours}`} className="rounded-full bg-night px-4 py-2.5 text-sm font-bold text-white">
              {user ? "Mon espace" : "Essayer"}
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto grid max-w-5xl items-center gap-10 px-5 pt-10 md:grid-cols-[3fr_2fr] md:pt-20">
          <div className="text-center md:text-left">
            <p className="inline-block rounded-full bg-cream px-3 py-1.5 text-xs font-semibold text-bark sm:text-sm">
              {paris ? `Marathon de Paris, 4 avril 2027 : plus que ${weeks} semaines` : "Bêta gratuite · données hébergées en France"}
            </p>
            <h1 className="title-cd mt-4 text-5xl md:text-7xl">
              {paris ? "Ton premier marathon, préparé pas à pas." : "Ton plan d'endurance, écrit avec toi."}
            </h1>
            <p className="mt-5 text-base leading-relaxed text-ink/80 md:text-lg">
              Un coach qui lit tes séances, te propose ta semaine et l&apos;envoie sur ta montre quand tu valides.
              {paris ? " Du premier footing à la ligne d'arrivée." : " Course, trail, marche, vélo, triathlon, natation."}
            </p>
            <div className="mt-7 flex flex-col items-center gap-3 md:flex-row md:gap-4">
              <Link href={cta.href} className="btn-primary shrink-0 whitespace-nowrap px-7 py-4 text-base">{cta.label}</Link>
              <span className="text-sm text-muted">Gratuit pendant la bêta. Trois questions, puis ta première semaine.</span>
            </div>
          </div>
          <PhoneMock />
        </section>

        <section className="mx-auto max-w-5xl px-5 py-16 md:py-24">
          <h2 className="title-cd text-4xl md:text-5xl">Tout ton entraînement au même endroit</h2>
          <ol className="mt-8 grid gap-x-10 md:grid-cols-2">
            {steps.map((s) => (
              <li key={s.n} className="flex gap-4 border-t border-line py-5">
                <span className="title-cd w-9 shrink-0 text-2xl text-rust">{s.n}</span>
                <div>
                  <h3 className="title-cd text-2xl">{s.t}</h3>
                  <p className="mt-1.5 leading-relaxed text-ink/80">{s.d}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="bg-night px-5 py-16 text-white md:py-20">
          <div className="mx-auto grid max-w-5xl gap-10 md:grid-cols-3">
            <div>
              <h2 className="title-cd text-3xl text-peach">Il part de ta réalité</h2>
              <p className="mt-3 leading-relaxed text-white/80">
                Ce que tu as couru ces dernières semaines, ton sommeil, ta forme : le plan se cale sur ton niveau du moment. Si ton objectif est trop
                ambitieux, il te le dit franchement.
              </p>
            </div>
            <div>
              <h2 className="title-cd text-3xl text-peach">Tu gardes la main</h2>
              <p className="mt-3 leading-relaxed text-white/80">
                Le coach propose, tu décides. Une séance ne te va pas ? Dis-le-lui, il ajuste. Tu peux tout modifier en cours de route.
              </p>
            </div>
            <div>
              <h2 className="title-cd text-3xl text-peach">Il s&apos;adapte à ta vie</h2>
              <p className="mt-3 leading-relaxed text-white/80">
                Horaires de travail, séances de club, pas de côtes près de chez toi, home trainer ou pas : dis-le une fois, il s&apos;en souvient.
              </p>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-5 py-16 md:py-20">
          <div className="card grid gap-6 p-6 md:grid-cols-2 md:items-center md:p-10">
            <div>
              <h2 className="title-cd text-4xl">Ta montre reste ta montre</h2>
              <p className="mt-3 leading-relaxed text-ink/80">
                GritGrove passe par intervals.icu, un service gratuit qui récupère les séances de ta montre ou de Strava et envoie tes entraînements
                vers ta montre. On te guide pas à pas si tu n&apos;as pas encore de compte.
              </p>
            </div>
            <ul className="flex flex-wrap gap-2 md:justify-end">
              {["Garmin", "Coros", "Suunto", "Polar", "Strava", "intervals.icu"].map((b) => (
                <li key={b} className="rounded-full border border-line px-4 py-2 text-sm font-semibold">{b}</li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-5 pb-16">
          <div className="flex flex-col gap-4 rounded-[22px] bg-cream p-6 md:flex-row md:items-center md:justify-between md:p-8">
            <div>
              <h2 className="title-cd text-3xl">Un humain quand tu en as besoin</h2>
              <p className="mt-2 max-w-2xl text-ink/80">Un doute, une douleur, une grosse décision ? Tu peux échanger avec un coach humain sur ta préparation, en un clic depuis l&apos;app.</p>
            </div>
          </div>
        </section>

        <section className="px-5 pb-20 text-center">
          <Image src="/gritgrove-mark.svg" alt="" width={84} height={60} className="mx-auto" />
          <h2 className="title-cd mt-4 text-4xl md:text-5xl">Ta première semaine t&apos;attend</h2>
          <Link href={cta.href} className="btn-primary mt-6 px-7 py-4 text-base">{cta.label}</Link>
          <p className="mt-3 text-sm text-muted">Sans carte bancaire. Tu peux tout supprimer en un clic.</p>
          <p className="mx-auto mt-10 max-w-2xl text-xs text-ink/50">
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

/** Aperçu de l'écran « Aujourd'hui » dans un téléphone, pour montrer l'app dès la page d'accueil. */
function PhoneMock() {
  const week = ["done", "rest", "plan", "rest", "plan", "rest", "plan"];
  return (
    <div className="relative mx-auto h-[440px] w-full max-w-[340px] overflow-hidden md:h-[520px]" aria-hidden="true">
      <div className="absolute top-20 left-1/2 h-[320px] w-[320px] -translate-x-1/2 rounded-full bg-peach/35" />
      <div className="absolute top-0 left-1/2 w-[250px] -translate-x-1/2 rounded-[40px] bg-night p-2.5 shadow-2xl">
        <div className="flex h-[500px] flex-col gap-2.5 overflow-hidden rounded-[32px] bg-paper px-3.5 pt-8">
          <div className="flex items-baseline justify-between"><span className="title-cd text-2xl">Semi de Lille</span><span className="title-cd text-2xl text-rust">J-83</span></div>
          <div className="h-1 rounded-full bg-line"><div className="h-1 w-1/4 rounded-full bg-rust" /></div>
          <div className="flex items-end gap-1.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-cream"><Image src="/gritgrove-mark.svg" alt="" width={20} height={14} /></span>
            <span className="rounded-xl rounded-bl-sm border border-line bg-white px-2.5 py-1.5 text-[10px] leading-snug">Belle semaine, 3 séances sur 3. Aujourd&apos;hui on court tranquille.</span>
          </div>
          <div className="space-y-2 rounded-2xl bg-night p-3 text-white">
            <span className="inline-block rounded-full bg-peach px-2 py-0.5 text-[8px] font-bold text-night">AUJOURD&apos;HUI</span>
            <p className="title-cd text-[22px]">Footing en endurance</p>
            <p className="title-cd text-base">45 min · facile</p>
            <p className="rounded-full bg-rust py-2 text-center text-[10px] font-bold">Voir le détail</p>
          </div>
          <div className="rounded-xl border border-line bg-white p-2.5">
            <p className="title-cd text-sm">Ta semaine</p>
            <div className="mt-2 flex justify-between">
              {week.map((w, i) => (
                <span key={i} className={`h-6 w-6 rounded-full ${w === "done" ? "bg-rust" : w === "plan" ? "bg-cream" : "border border-dashed border-line"}`} />
              ))}
            </div>
          </div>
          <div className="rounded-xl border border-line bg-white p-2.5">
            <p className="title-cd text-sm">Ta forme</p>
            <p className="mt-1 text-[10px] font-semibold">Tu encaisses bien, c&apos;est voulu.</p>
            <div className="mt-1.5 h-1.5 rounded-full bg-[linear-gradient(90deg,#8C2E13,#C65E33_40%,#F2A16D_70%,#FDECDA)]" />
          </div>
        </div>
      </div>
    </div>
  );
}
