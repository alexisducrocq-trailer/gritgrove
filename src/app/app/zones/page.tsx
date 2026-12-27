import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { zoneSportsFor, zoneState } from "@/lib/zone-tests";
import { FEEL_ZONES, PREPARATION, PROFILE_SPORT, PROTOCOL, SPORT_TITLE, SV1_AFTER, SV2_AFTER, ZONES, feelOnly, hasValues, paceText, zoneReference, zoneValues, type ZoneSport } from "@/lib/zones";
import { SWIM_ZONES, swims } from "@/lib/triathlon";
import { todayParis } from "@/lib/coach/context";
import { AppHeader } from "../nav";
import { PrintButton } from "./print-button";

export const metadata = { title: "Mes zones" };

const fmtLong = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const fmtShort = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const SOURCE: Record<string, string> = { test: "ton test de terrain", course: "une course récente", intervals: "tes réglages intervals.icu" };

export default async function ZonesPage({ searchParams }: PageProps<"/app/zones">) {
  const user = await requireUser();
  const [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.userId, user.id));
  if (!profile?.onboardedAt) redirect("/onboarding");
  const asked = (await searchParams).sport;
  let sports = zoneSportsFor(profile.sport);
  if (profile.sport === "natation") {
    // Nageur : la course à pied n'a sa place ici que s'il a déjà des valeurs ou un test prévu.
    const { current: c, planned: p } = await zoneState(user.id, "course");
    if (!c && !p) sports = [];
  }
  const swimTab = swims(profile.sport);
  if (swimTab && (asked === "natation" || !sports.length || (profile.sport === "natation" && !asked))) {
    // Sans montre ni valeurs, course et vélo partagent la page au ressenti : un seul onglet pour les deux.
    const states = await Promise.all(sports.map((s) => zoneState(user.id, s)));
    const feel = sports.length > 1 && feelOnly(profile.sport, profile.equipment?.watch) && !states.some((z) => z.current || z.planned);
    return <SwimZonesPage firstName={profile.firstName} tabs={<Tabs sports={sports} active="natation" swim feel={feel} />} />;
  }
  const sport: ZoneSport = sports.includes(asked as ZoneSport) ? (asked as ZoneSport) : sports[0];
  const { current, planned } = await zoneState(user.id, sport);
  const t = current ?? null;
  const filled = hasValues(sport, t);
  const zones = ZONES[sport];
  const today = todayParis();
  const daysToTest = planned?.plannedDate ? Math.round((Date.parse(planned.plannedDate) - Date.parse(today)) / 86400_000) : null;
  const beginner = profile.experience === "debutant";
  const protocol = PROTOCOL[sport];

  // Marche ou pas de montre, et rien de mesuré : une version au ressenti, sans pourcentages ni test.
  if (!filled && !planned && feelOnly(profile.sport, profile.equipment?.watch)) {
    const others = swimTab ? await Promise.all(sports.filter((s) => s !== sport).map((s) => zoneState(user.id, s))) : [];
    const sharedFeel = sports.length > 1 && !others.some((z) => z.current || z.planned);
    return <FeelZonesPage firstName={profile.firstName} sportName={swimTab ? (sharedFeel ? "Course et vélo" : SPORT_TITLE[sport]) : PROFILE_SPORT[profile.sport] ?? "Endurance"}
      tabs={swimTab ? <Tabs sports={sports} active={sport} swim feel={sharedFeel} /> : null} />;
  }

  const headline: [string, string][] = [];
  if (t?.lthr) headline.push(["FC seuil", `${t.lthr} bpm`]);
  if (sport === "course" && t?.thresholdPaceSec) headline.push(["Allure seuil", paceText(t.thresholdPaceSec)]);
  if (sport === "velo" && t?.ftp) headline.push(["FTP", `${t.ftp} W`]);
  if (t?.maxHr) headline.push(["FC max", `${t.maxHr} bpm`]);

  return (
    <div className="flex min-h-full flex-col">
      {/* « contents » : la réserve de la barre d'onglets reste en bas de page (sinon grand vide en haut sur téléphone). */}
      <div className="contents print:hidden"><AppHeader /></div>
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-4 px-4 py-5 print:max-w-none print:p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Tabs sports={sports} active={sport} swim={swimTab} />
          <PrintButton />
        </div>

        {/* Le document lui-même : pensé pour l'écran et pour une page A4 paysage. */}
        <article className="zones-doc relative overflow-hidden rounded-[22px] border border-line bg-white p-5 sm:p-8 print:rounded-none print:border-0 print:px-[9mm] print:py-[7mm]">
          <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-cream/70" />
          <header className="relative flex flex-wrap items-start justify-between gap-6 print:flex-nowrap">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-rust-dark">GritGrove, ton coach d&apos;endurance</p>
              <h1 className="title-cd mt-1 text-5xl sm:text-6xl print:text-4xl">Zones d&apos;entraînement</h1>
              <p className="title-cd mt-1 text-2xl text-rust">{SPORT_TITLE[sport]}</p>
            </div>
            <div className="text-right">
              {profile.firstName && <p className="title-cd text-3xl text-muted">{profile.firstName}</p>}
              {filled ? (
                <>
                  <div className="mt-1 flex flex-wrap justify-end gap-x-6 gap-y-1">
                    {headline.map(([l, v]) => (
                      <p key={l} className="title-cd text-2xl sm:text-3xl print:text-xl">{l} : <span className="text-rust">{v}</span></p>
                    ))}
                  </div>
                  <p className="mt-1 text-xs text-muted">Valeurs du {fmtShort(t!.testedOn ?? today)}, d&apos;après {SOURCE[t!.source ?? "test"]}.</p>
                </>
              ) : planned?.plannedDate ? (
                <p className="title-cd mt-1 text-2xl sm:text-3xl">Test prévu le <span className="text-rust">{fmtShort(planned.plannedDate)}</span></p>
              ) : (
                <p className="mt-1 max-w-xs text-sm text-muted">Tes valeurs apparaîtront ici après ton premier test de zones. En attendant, on s&apos;entraîne au ressenti.</p>
              )}
            </div>
          </header>

          {/* Seuils ventilatoires au-dessus des colonnes */}
          <div className={`relative mt-6 print:mt-3 hidden text-[11px] font-bold uppercase tracking-[0.06em] text-bark lg:grid print:grid ${sport === "velo" ? "grid-cols-7" : "grid-cols-5"}`}>
            {zones.map((z) => (
              <div key={z.n} className="relative h-5">
                {z.n === SV1_AFTER[sport] && <span className="absolute right-0 translate-x-1/2 whitespace-nowrap">Seuil 1 (SV1)</span>}
                {z.n === SV2_AFTER[sport] && <span className="absolute right-0 translate-x-1/2 whitespace-nowrap">Seuil 2 (SV2)</span>}
              </div>
            ))}
          </div>

          <ol className={`relative mt-2 grid gap-2 sm:grid-cols-2 lg:gap-1.5 print:gap-1.5 ${sport === "velo" ? "lg:grid-cols-7 print:grid-cols-7" : "lg:grid-cols-5 print:grid-cols-5"}`}>
            {zones.map((z) => {
              const values = zoneValues(sport, z, t ?? {});
              return (
                <li key={z.n} className="flex flex-col overflow-hidden rounded-2xl print:rounded-lg" style={{ background: z.bg, color: z.fg }}>
                  <div className="space-y-2 p-3.5 text-[13px] leading-snug lg:text-[12px] print:space-y-1 print:p-2 print:text-[8px]">
                    <p className="title-cd text-3xl print:text-xl">Zone {z.n}</p>
                    <p className="font-bold uppercase tracking-[0.04em]">{z.name}</p>
                    <p><span className="font-bold">Ressenti d&apos;effort :</span> {z.rpe} sur 10</p>
                    <ul className="space-y-0.5 opacity-90">{zoneReference(sport, z).map((r) => <li key={r}>{r}</li>)}</ul>
                    <p><span className="font-bold">Sensations :</span> {z.feel} {z.talk}</p>
                    <p><span className="font-bold">Temps limite :</span> {z.limit}</p>
                    <p><span className="font-bold">Exemples :</span> {z.examples}</p>
                  </div>
                  <div className="mt-auto border-t border-current/20 bg-black/5 p-3 print:p-2">
                    <p className="text-[11px] font-bold uppercase tracking-[0.06em] opacity-80">Tes repères</p>
                    {values.length ? values.map((v) => <p key={v} className="title-cd text-xl print:text-base">{v}</p>)
                      : <p className="text-[12px] opacity-75 print:text-[9px]">Après ton test</p>}
                  </div>
                </li>
              );
            })}
          </ol>

          <div className="relative mt-6 grid gap-5 text-sm leading-relaxed lg:grid-cols-3 print:mt-3 print:grid-cols-3 print:gap-4 print:text-[8.5px] print:leading-snug">
            <section>
              <h2 className="title-cd text-2xl text-bark print:text-base">Comment on s&apos;en sert</h2>
              <p className="mt-1">L&apos;essentiel de tes séances se passe en zone 1 et 2, sous le premier seuil : c&apos;est là que se construit l&apos;endurance, sans fatigue inutile. Une ou deux fois par semaine, on va chercher les zones 3 à 5 pour progresser en vitesse. Chaque séance que je te propose indique la zone visée, et ta montre te guide.</p>
            </section>
            <section>
              <h2 className="title-cd text-2xl text-bark print:text-base">Ton test de zones</h2>
              {planned?.plannedDate ? (
                <p className="mt-1">Prévu le <span className="font-semibold">{fmtLong(planned.plannedDate)}</span>{daysToTest != null && daysToTest >= 0 ? (daysToTest === 0 ? ", aujourd'hui" : `, dans ${daysToTest} jour${daysToTest > 1 ? "s" : ""}`) : ""}. {protocol.title} : {protocol.steps.join(" ")} {protocol.result}</p>
              ) : beginner && !filled ? (
                <p className="mt-1">Pour l&apos;instant, pas de test à fond : on construit d&apos;abord ta base pendant 4 à 6 semaines, au ressenti. Ton premier test sera annoncé à l&apos;avance et deviendra une étape de ta préparation. {protocol.result}</p>
              ) : (
                <p className="mt-1">{protocol.title} : {protocol.steps.join(" ")} {protocol.result} Je te le programme et te l&apos;annonce quelques jours à l&apos;avance. On le refait toutes les 8 à 12 semaines pour suivre tes progrès.</p>
              )}
            </section>
            <section>
              <h2 className="title-cd text-2xl text-bark print:text-base">Bon à savoir</h2>
              <p className="mt-1">Les pourcentages sont des repères. Seul un test sur le terrain, ou en laboratoire, personnalise vraiment tes zones. Elles évoluent avec toi : après chaque test, ce document se met à jour. Pour que ta montre affiche les mêmes zones, reporte tes seuils dans intervals.icu (le coach te guide).</p>
            </section>
          </div>

          <footer className="relative mt-6 flex items-center justify-between border-t border-line pt-4 print:mt-3 print:pt-2">
            <span className="flex items-center gap-2">
              <Image src="/gritgrove-mark.svg" alt="" width={34} height={24} />
              <span className="font-brand text-lg font-extrabold text-bark">GritGrove</span>
            </span>
            <span className="text-sm font-semibold text-muted">gritgrove.fr</span>
          </footer>
        </article>

        {planned?.plannedDate && daysToTest != null && daysToTest >= 0 && (
          <section className="card print:hidden">
            <h2 className="title-cd text-2xl">Se préparer au test</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink/85">{PREPARATION.map((p) => <li key={p}>{p}</li>)}</ul>
          </section>
        )}
      </main>
    </div>
  );
}

/** Document « Mes zones » au ressenti : trois zones, l'échelle sur 10 et le test de la parole. */
function FeelZonesPage({ firstName, sportName, tabs }: { firstName: string | null; sportName: string; tabs?: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-col">
      {/* « contents » : la réserve de la barre d'onglets reste en bas de page (sinon grand vide en haut sur téléphone). */}
      <div className="contents print:hidden"><AppHeader /></div>
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-4 px-4 py-5 print:max-w-none print:p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">{tabs ?? <span />}<PrintButton /></div>
        <article className="relative overflow-hidden rounded-[22px] border border-line bg-white p-5 sm:p-8 print:rounded-none print:border-0 print:px-[9mm] print:py-[7mm]">
          <header className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-rust-dark">GritGrove, ton coach d&apos;endurance</p>
              <h1 className="title-cd mt-1 text-5xl sm:text-6xl print:text-4xl">Zones d&apos;effort</h1>
              <p className="title-cd mt-1 text-2xl text-rust">{sportName}, au ressenti</p>
            </div>
            {firstName && <p className="title-cd text-3xl text-muted">{firstName}</p>}
          </header>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-ink/85">
            Pas besoin de montre ni de cardio : ton corps te dit dans quelle zone tu es. Note ton effort de 1 (très facile) à 10 (à fond),
            et fais le test de la parole : essaie de dire une phrase à voix haute, ou dans ta tête.
          </p>
          <ol className="mt-5 grid gap-2 sm:grid-cols-3">
            {FEEL_ZONES.map((z) => (
              <li key={z.n} className="space-y-2 rounded-2xl p-4 text-[13px] leading-snug" style={{ background: z.bg, color: z.fg }}>
                <p className="title-cd text-3xl">Zone {z.n}</p>
                <p className="font-bold uppercase tracking-[0.04em]">{z.name}</p>
                <p><span className="font-bold">Effort :</span> {z.rpe} sur 10</p>
                <p><span className="font-bold">Test de la parole :</span> {z.talk}</p>
                <p><span className="font-bold">Sensations :</span> {z.feel}</p>
                <p><span className="font-bold">Quand :</span> {z.use}</p>
              </li>
            ))}
          </ol>
          <section className="mt-6 text-sm leading-relaxed">
            <h2 className="title-cd text-2xl text-bark">Comment on s&apos;en sert</h2>
            <p className="mt-1">Chaque séance que je te propose dit dans quelle zone rester. Dans le doute, ralentis : on progresse surtout en zone 1, en sortant de chaque séance avec l&apos;envie de revenir. Si un jour tu t&apos;équipes d&apos;une montre, on affinera ces repères ensemble.</p>
          </section>
          <footer className="mt-6 flex items-center justify-between border-t border-line pt-4">
            <span className="flex items-center gap-2">
              <Image src="/gritgrove-mark.svg" alt="" width={34} height={24} />
              <span className="font-brand text-lg font-extrabold text-bark">GritGrove</span>
            </span>
            <span className="text-sm font-semibold text-muted">gritgrove.fr</span>
          </footer>
        </article>
      </main>
    </div>
  );
}

/** Onglets de la page. `feel` : course et vélo partagent la même page au ressenti, donc un seul onglet. */
function Tabs({ sports, active, swim = false, feel = false }: { sports: ZoneSport[]; active: ZoneSport | "natation"; swim?: boolean; feel?: boolean }) {
  const items: [string, string, boolean][] = feel
    ? [[sports[0], "Course et vélo", active !== "natation"]]
    : sports.map((s) => [s, SPORT_TITLE[s], s === active]);
  if (swim) items.push(["natation", "Natation", active === "natation"]);
  if (items.length < 2) return <span />;
  return (
    <nav className="flex flex-wrap gap-2">
      {items.map(([key, label, on]) => (
        <Link key={key} href={`/app/zones?sport=${key}`} aria-current={on ? "page" : undefined} className={`rounded-full px-4 py-2 text-sm font-semibold ${on ? "bg-night text-white" : "border border-line bg-white"}`}>{label}</Link>
      ))}
    </nav>
  );
}

/** Repères de natation, au ressenti : dans l'eau, ni test de la parole ni fréquence cardiaque fiable. */
function SwimZonesPage({ firstName, tabs }: { firstName: string | null; tabs: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-col">
      <div className="contents print:hidden"><AppHeader /></div>
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-4 px-4 py-5 print:max-w-none print:p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">{tabs}<PrintButton /></div>
        <article className="relative overflow-hidden rounded-[22px] border border-line bg-white p-5 sm:p-8 print:rounded-none print:border-0 print:px-[9mm] print:py-[7mm]">
          <header className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-rust-dark">GritGrove, ton coach d&apos;endurance</p>
              <h1 className="title-cd mt-1 text-5xl sm:text-6xl print:text-4xl">Allures de nage</h1>
              <p className="title-cd mt-1 text-2xl text-rust">Natation, au ressenti</p>
            </div>
            {firstName && <p className="title-cd text-3xl text-muted">{firstName}</p>}
          </header>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-ink/85">
            Dans l&apos;eau, tu ne peux pas parler pour vérifier ton effort, et le cardio au poignet se trompe souvent. Fie-toi à ta respiration
            et à la qualité de ta nage, puis note ton effort de 1 (très facile) à 10 (à fond).
          </p>
          <ol className="mt-5 grid gap-2 sm:grid-cols-3 print:grid-cols-3">
            {SWIM_ZONES.map((z) => (
              <li key={z.n} className="space-y-2 rounded-2xl p-4 text-[13px] leading-snug" style={{ background: z.bg, color: z.fg }}>
                <p className="title-cd text-3xl">{z.name}</p>
                <p><span className="font-bold">Effort :</span> {z.rpe} sur 10</p>
                <p><span className="font-bold">Sensations :</span> {z.feel}</p>
                <p><span className="font-bold">Repos au bord :</span> {z.rest}</p>
                <p><span className="font-bold">Quand :</span> {z.use}</p>
              </li>
            ))}
          </ol>
          <section className="mt-6 text-sm leading-relaxed">
            <h2 className="title-cd text-2xl text-bark">Comment on s&apos;en sert</h2>
            <p className="mt-1">Chaque séance de natation que je te propose dit à quelle allure nager. Si tu finis une longueur à bout de souffle en nage facile, ralentis ou prends quelques secondes de plus au bord. En natation, bien nager compte plus que nager fort. Dès que ta technique se dégrade, repose-toi.</p>
          </section>
          <footer className="mt-6 flex items-center justify-between border-t border-line pt-4">
            <span className="flex items-center gap-2">
              <Image src="/gritgrove-mark.svg" alt="" width={34} height={24} />
              <span className="font-brand text-lg font-extrabold text-bark">GritGrove</span>
            </span>
            <span className="text-sm font-semibold text-muted">gritgrove.fr</span>
          </footer>
        </article>
      </main>
    </div>
  );
}
