import Link from "next/link";
import { Logo, Footer } from "@/components/brand";
import { getCurrentUser } from "@/lib/auth";

const RACE_DATE = "2027-04-04";

function weeksUntilRace() {
  const today = new Date(new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }));
  return Math.max(0, Math.floor((Date.parse(RACE_DATE) - today.getTime()) / (7 * 86400_000)));
}

export default async function Home() {
  const user = await getCurrentUser();
  const weeks = weeksUntilRace();
  const cta = user ? { href: "/app", label: "Ouvrir mon coach" } : { href: "/connexion", label: "Commencer ma préparation" };

  return (
    <div className="flex min-h-full flex-col">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-5">
        <Logo />
        <Link href={user ? "/app" : "/connexion"} className="text-sm font-semibold text-forest hover:underline">
          {user ? "Mon espace" : "Se connecter"}
        </Link>
      </header>

      <main className="flex-1">
        <section className="mx-auto max-w-5xl px-4 pt-8 pb-16 md:pt-16">
          <p className="mb-4 inline-block rounded-full bg-cream px-3 py-1 text-sm font-semibold text-rust-dark">
            Marathon de Paris, dimanche 4 avril 2027 : plus que {weeks} semaines
          </p>
          <h1 className="max-w-3xl font-display text-4xl font-bold leading-tight text-forest md:text-6xl">
            Votre plan marathon démarre cette semaine.
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-ink/80">
            GritGrove est un coach qui part de vos vraies séances et de votre forme, tient compte de vos horaires et de votre matériel,
            puis écrit chaque entraînement directement sur votre montre. Il ajuste la semaine dès qu&apos;un imprévu tombe.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link href={cta.href} className="btn-primary text-lg">{cta.label}</Link>
            <span className="text-sm text-ink/60">Gratuit pendant la bêta. Trois questions et c&apos;est parti.</span>
          </div>
        </section>

        <section className="bg-forest py-16 text-white">
          <div className="mx-auto grid max-w-5xl gap-8 px-4 md:grid-cols-3">
            <div>
              <h2 className="font-display text-2xl text-anis">Il part de votre réalité</h2>
              <p className="mt-2 text-white/85">
                Vos six dernières semaines d&apos;entraînement, votre sommeil, votre fréquence cardiaque au repos : le plan se cale sur ce que vous
                faites déjà, pas sur un programme générique. Premier marathon ou record à battre, il vous dit franchement ce qui est jouable.
              </p>
            </div>
            <div>
              <h2 className="font-display text-2xl text-anis">Il s&apos;adapte à votre vie</h2>
              <p className="mt-2 text-white/85">
                Horaires de travail, séance du club le mercredi, pas de côtes près de chez vous, home trainer ou pas : dites-le une fois,
                il s&apos;en souvient. Une réunion qui déborde ? Prévenez-le, il réorganise la semaine.
              </p>
            </div>
            <div>
              <h2 className="font-display text-2xl text-anis">Il vérifie ce que ça donne</h2>
              <p className="mt-2 text-white/85">
                Après chaque semaine, il compare le prévu et le réalisé et rend un verdict clair. Vos séances faciles étaient trop rapides ?
                Il le voit et corrige.
              </p>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-4 py-16">
          <h2 className="font-display text-3xl font-bold text-forest">Comment ça marche</h2>
          <ol className="mt-8 grid gap-6 md:grid-cols-3">
            <li className="card">
              <p className="font-display text-4xl text-rust">1</p>
              <h3 className="mt-2 font-semibold">Créez votre compte</h3>
              <p className="mt-1 text-ink/75">Un email suffit, pas de mot de passe. Puis trois questions : votre course, vos disponibilités, votre matériel.</p>
            </li>
            <li className="card">
              <p className="font-display text-4xl text-rust">2</p>
              <h3 className="mt-2 font-semibold">Reliez intervals.icu</h3>
              <p className="mt-1 text-ink/75">
                Ce service gratuit récupère les séances de votre montre Garmin, Coros, Suunto, Polar ou de Strava. Un clic pour autoriser GritGrove,
                on vous guide si vous n&apos;avez pas encore de compte.
              </p>
            </li>
            <li className="card">
              <p className="font-display text-4xl text-rust">3</p>
              <h3 className="mt-2 font-semibold">Recevez vos séances</h3>
              <p className="mt-1 text-ink/75">Le coach prépare vos deux prochaines semaines, les envoie sur votre montre et reste disponible pour en parler.</p>
            </li>
          </ol>
        </section>

        <section className="mx-auto max-w-5xl px-4 pb-16">
          <div className="card flex flex-col gap-4 bg-cream md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="font-display text-2xl text-forest">Besoin d&apos;un humain de temps en temps ?</h2>
              <p className="mt-1 max-w-2xl text-ink/80">
                Alexis, coureur et créateur de GritGrove, peut échanger avec vous sur votre préparation. La demande se fait en un clic depuis l&apos;app.
              </p>
            </div>
            <Link href={cta.href} className="btn-forest shrink-0">{cta.label}</Link>
          </div>
          <p className="mt-8 text-xs text-ink/50">
            Pas seulement pour le marathon : course sur route, trail, vélo, triathlon, natation. GritGrove est un projet indépendant, sans lien avec
            l&apos;organisation du Marathon de Paris. Il ne remplace pas un avis médical.
          </p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
