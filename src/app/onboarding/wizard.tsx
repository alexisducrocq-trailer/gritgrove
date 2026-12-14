"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { saveOnboarding, type OnboardingInput } from "./actions";

const DAYS = [
  ["lun", "Lundi"], ["mar", "Mardi"], ["mer", "Mercredi"], ["jeu", "Jeudi"],
  ["ven", "Vendredi"], ["sam", "Samedi"], ["dim", "Dimanche"],
] as const;
type Day = (typeof DAYS)[number][0];
const MINUTES = [0, 30, 45, 60, 75, 90, 120, 150, 180, 240];

type Goal = "paris" | "autre" | "aucune";
const DRAFT_KEY = "gg_onboarding_brouillon";

export type Initial = Partial<OnboardingInput> & { goalChoice?: Goal };

function Choice({ active, onClick, title, sub }: { active: boolean; onClick: () => void; title: string; sub?: string }) {
  return (
    <button type="button" onClick={onClick}
      className={`w-full rounded-xl border-2 p-4 text-left transition ${active ? "border-bark bg-cream" : "border-bark/15 bg-white hover:border-bark/40"}`}>
      <span className="block font-semibold text-bark">{title}</span>
      {sub && <span className="mt-0.5 block text-sm text-ink/70">{sub}</span>}
    </button>
  );
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-bark/15 bg-white px-4 py-3">
      <span>{label}</span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-5 w-5 accent-bark" />
    </label>
  );
}

function toNumber(v: string) {
  const n = Number(v.replace(",", ".").replace(/[^\d.]/g, ""));
  return v.trim() && n > 0 ? Math.round(n * 1000) / 1000 : undefined;
}
function toInt(v: string) {
  const n = toNumber(v);
  return n === undefined ? undefined : Math.round(n);
}

/** Répartition de départ selon le volume déclaré (modifiable à l'étape 2). */
function daysFor(volume: string): Record<Day, number> {
  const z = { lun: 0, mar: 0, mer: 0, jeu: 0, ven: 0, sam: 0, dim: 0 };
  if (volume === "plus de 6 h") return { ...z, mar: 60, mer: 60, jeu: 60, ven: 45, sam: 90, dim: 120 };
  if (volume === "4 à 6 h") return { ...z, mar: 60, mer: 45, jeu: 60, sam: 60, dim: 90 };
  if (volume === "2 à 4 h") return { ...z, mar: 45, jeu: 45, sam: 60, dim: 60 };
  return { ...z, mar: 30, jeu: 30, sam: 45 };
}

export function Wizard({ initial, parcours }: { initial: Initial; parcours: "paris" | "general" }) {
  const [step, setStep] = useState(0);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [firstName, setFirstName] = useState(initial.firstName ?? "");
  const [goal, setGoal] = useState<Goal | null>(initial.goalChoice ?? (parcours === "paris" ? "paris" : null));
  const [goalName, setGoalName] = useState(initial.goalChoice === "autre" ? initial.goalName ?? "" : "");
  const [goalDate, setGoalDate] = useState(initial.goalChoice === "autre" ? initial.goalDate ?? "" : "");
  const [sport, setSport] = useState<OnboardingInput["sport"]>(initial.sport ?? "course");
  const [goalTarget, setGoalTarget] = useState(initial.goalTarget ?? "");
  const [sportDetail, setSportDetail] = useState(initial.sportDetail ?? "");
  const [goalDistance, setGoalDistance] = useState(initial.goalChoice === "autre" && initial.goalDistanceKm ? String(initial.goalDistanceKm) : "");
  const [goalElevation, setGoalElevation] = useState(initial.goalChoice === "autre" && initial.goalElevationM != null ? String(initial.goalElevationM) : "");
  const [experience, setExperience] = useState<OnboardingInput["experience"]>(initial.experience ?? "debutant");
  const [weeklyVolume, setWeeklyVolume] = useState(initial.weeklyVolume ?? "");

  const [days, setDays] = useState<Record<Day, number>>((initial.days as Record<Day, number>) ?? daysFor(""));
  // Tant que l'athlète n'a pas touché aux jours, ils suivent le volume qu'il a déclaré.
  const [daysTouched, setDaysTouched] = useState(Boolean(initial.days));
  const [longDay, setLongDay] = useState<Day>((initial.longDay as Day) ?? "dim");
  const [notes, setNotes] = useState(initial.availabilityNotes ?? "");

  const [watch, setWatch] = useState<OnboardingInput["watch"]>(initial.watch ?? "montre");
  const [homeTrainer, setHomeTrainer] = useState(initial.homeTrainer ?? false);
  const [treadmill, setTreadmill] = useState(initial.treadmill ?? false);
  const [hills, setHills] = useState<OnboardingInput["hills"]>(initial.hills ?? "un_peu");
  const [closedCircuit, setClosedCircuit] = useState(initial.closedCircuit ?? false);
  const [clubSessions, setClubSessions] = useState(initial.clubSessions ?? "");
  const [consent, setConsent] = useState(false);

  // Brouillon local : une pause, un rechargement ou une nouvelle version du site ne fait rien perdre.
  const snapshot = { step, firstName, goal, goalName, goalDate, goalDistance, goalElevation, sport, sportDetail, goalTarget, daysTouched, experience, weeklyVolume, days, longDay, notes, watch, homeTrainer, treadmill, hills, closedCircuit, clubSessions };
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const d = JSON.parse(raw) as Partial<typeof snapshot>;
      /* eslint-disable react-hooks/set-state-in-effect -- restauration unique du brouillon après hydratation */
      if (d.firstName !== undefined) setFirstName(d.firstName);
      if (d.goal !== undefined) setGoal(d.goal);
      if (d.goalName !== undefined) setGoalName(d.goalName);
      if (d.goalDate !== undefined) setGoalDate(d.goalDate);
      if (d.sport) setSport(d.sport);
      if (d.goalTarget !== undefined) setGoalTarget(d.goalTarget);
      if (d.sportDetail !== undefined) setSportDetail(d.sportDetail);
      if (d.daysTouched !== undefined) setDaysTouched(d.daysTouched);
      if (d.goalDistance !== undefined) setGoalDistance(d.goalDistance);
      if (d.goalElevation !== undefined) setGoalElevation(d.goalElevation);
      if (d.experience) setExperience(d.experience);
      if (d.weeklyVolume !== undefined) setWeeklyVolume(d.weeklyVolume);
      if (d.days) setDays(d.days);
      if (d.longDay) setLongDay(d.longDay);
      if (d.notes !== undefined) setNotes(d.notes);
      if (d.watch) setWatch(d.watch);
      if (d.homeTrainer !== undefined) setHomeTrainer(d.homeTrainer);
      if (d.treadmill !== undefined) setTreadmill(d.treadmill);
      if (d.hills) setHills(d.hills);
      if (d.closedCircuit !== undefined) setClosedCircuit(d.closedCircuit);
      if (d.clubSessions !== undefined) setClubSessions(d.clubSessions);
      if (typeof d.step === "number") setStep(Math.min(2, Math.max(0, d.step)));
      /* eslint-enable react-hooks/set-state-in-effect */
    } catch { /* stockage indisponible : on continue sans brouillon */ }
  }, []);
  const snapshotJson = JSON.stringify(snapshot);
  useEffect(() => {
    if (!restored.current) return;
    try { localStorage.setItem(DRAFT_KEY, snapshotJson); } catch { /* ignore */ }
  }, [snapshotJson]);

  const totalMin = Object.values(days).reduce((a, b) => a + b, 0);
  const isMarathon = goal === "paris" || /marathon/i.test(goalName);
  const activeDays = DAYS.filter(([k]) => days[k] > 0);
  // La séance longue tombe forcément un jour où l'athlète a du temps : sinon on prend le jour le plus disponible.
  const effectiveLongDay: Day = days[longDay] > 0 || !activeDays.length ? longDay
    : activeDays.reduce((best, [k]) => (days[k] > days[best] ? k : best), activeDays[0][0]);
  const showElevation = sport !== "course" && sport !== "natation";

  const canNext =
    step === 0 ? goal !== null && (goal !== "autre" || (goalName.trim() && goalDate)) && weeklyVolume !== ""
    : step === 1 ? totalMin > 0
    : consent;

  function submit() {
    setError(null);
    const input: OnboardingInput = {
      firstName: firstName || undefined,
      sport: goal === "paris" ? "course" : sport,
      goalName: goal === "paris" ? "Marathon de Paris" : goal === "autre" ? goalName : undefined,
      goalDate: goal === "paris" ? "2027-04-04" : goal === "autre" ? goalDate : "",
      goalTarget: goalTarget || undefined,
      sportDetail: sport === "autre" ? sportDetail || undefined : undefined,
      goalDistanceKm: goal === "paris" ? 42.195 : goal === "autre" ? toNumber(goalDistance) : undefined,
      goalElevationM: goal === "autre" && showElevation ? toInt(goalElevation) : undefined,
      experience, weeklyVolume, days, longDay: effectiveLongDay,
      availabilityNotes: notes || undefined,
      watch, homeTrainer, treadmill, hills, closedCircuit,
      clubSessions: clubSessions || undefined,
      consent: consent as true,
    };
    start(async () => {
      try {
        const res = await saveOnboarding(input);
        if (res?.error) setError(res.error);
        else try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
      } catch (e) {
        // La redirection de fin d'onboarding passe par une exception interne de Next : on la laisse filer.
        if (e && typeof e === "object" && "digest" in e && String((e as { digest?: string }).digest).startsWith("NEXT_REDIRECT")) {
          try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
          throw e;
        }
        console.error(e);
        setError("La connexion a été interrompue ou le site vient d'être mis à jour. Tes réponses sont gardées : recharge la page, puis clique à nouveau sur « C'est parti ».");
      }
    });
  }

  return (
    <div>
      <p className="mb-2 text-sm text-ink/60">
        Étape {step + 1} sur 3{step === 0 ? " : trois questions, environ 3 minutes. Ensuite, ton coach te propose tout de suite ta première semaine." : ""}
      </p>
      <div className="mb-8 flex gap-2" aria-label={`Étape ${step + 1} sur 3`}>
        {[0, 1, 2].map((i) => (
          <div key={i} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-rust" : "bg-bark/10"}`} />
        ))}
      </div>

      {step === 0 && (
        <section className="space-y-5">
          <h1 className="font-display text-3xl font-bold text-bark">Quel est ton objectif ?</h1>
          <div className="space-y-3">
            {(parcours === "paris" || initial.goalChoice === "paris") && (
              <Choice active={goal === "paris"} onClick={() => setGoal("paris")} title="Marathon de Paris" sub="Dimanche 4 avril 2027" />
            )}
            <Choice active={goal === "autre"} onClick={() => setGoal("autre")} title="Une autre course" sub="Route, trail, vélo, triathlon..." />
            <Choice active={goal === "aucune"} onClick={() => setGoal("aucune")} title="Pas de course pour l'instant" sub="Je veux progresser et m'entraîner régulièrement" />
          </div>

          {goal === "autre" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="label" htmlFor="goalName">Nom de la course</label>
                <input id="goalName" className="input" value={goalName} onChange={(e) => setGoalName(e.target.value)} placeholder="Ex. Semi de Lille, UTMB OCC..." />
              </div>
              <div>
                <label className="label" htmlFor="goalDate">Date</label>
                <input id="goalDate" type="date" className="input" value={goalDate} onChange={(e) => setGoalDate(e.target.value)} />
              </div>
              <div>
                <label className="label" htmlFor="sport">Sport</label>
                <select id="sport" className="input" value={sport} onChange={(e) => setSport(e.target.value as OnboardingInput["sport"])}>
                  <option value="course">Course sur route</option>
                  <option value="trail">Trail</option>
                  <option value="marche">Marche, marche nordique</option>
                  <option value="velo">Vélo</option>
                  <option value="triathlon">Triathlon</option>
                  <option value="natation">Natation</option>
                  <option value="autre">Autre</option>
                </select>
                {sport === "autre" && <input aria-label="Lequel ?" className="input mt-2" value={sportDetail} onChange={(e) => setSportDetail(e.target.value)} placeholder="Lequel ? Ex. ski de fond, aviron" />}
              </div>
              <div>
                <label className="label" htmlFor="goalDistance">Distance en km <span className="font-normal text-ink/50">(facultatif)</span></label>
                <input id="goalDistance" className="input" inputMode="decimal" value={goalDistance} onChange={(e) => setGoalDistance(e.target.value)} placeholder="Ex. 21,1" />
              </div>
              {showElevation && (
                <div>
                  <label className="label" htmlFor="goalElevation">Dénivelé positif en m <span className="font-normal text-ink/50">(facultatif)</span></label>
                  <input id="goalElevation" className="input" inputMode="numeric" value={goalElevation} onChange={(e) => setGoalElevation(e.target.value)} placeholder="Ex. 1500" />
                </div>
              )}
            </div>
          )}
          {goal === "aucune" && (
            <div>
              <label className="label" htmlFor="sport2">Sport principal</label>
              <select id="sport2" className="input" value={sport} onChange={(e) => setSport(e.target.value as OnboardingInput["sport"])}>
                <option value="course">Course sur route</option>
                <option value="trail">Trail</option>
                <option value="marche">Marche, marche nordique</option>
                <option value="velo">Vélo</option>
                <option value="triathlon">Triathlon</option>
                <option value="natation">Natation</option>
                <option value="autre">Autre</option>
              </select>
              {sport === "autre" && <input aria-label="Lequel ?" className="input mt-2" value={sportDetail} onChange={(e) => setSportDetail(e.target.value)} placeholder="Lequel ? Ex. ski de fond, aviron" />}
            </div>
          )}

          <div>
            <p className="label">Où en es-tu ?</p>
            <div className="grid gap-2 sm:grid-cols-3">
              <Choice active={experience === "debutant"} onClick={() => setExperience("debutant")} title="Je débute" sub="Peu ou pas de sport d'endurance régulier" />
              <Choice active={experience === "premier_marathon"} onClick={() => setExperience("premier_marathon")} title="Je pratique" sub="Régulièrement, sans plan structuré" />
              <Choice active={experience === "confirme"} onClick={() => setExperience("confirme")} title="Confirmé" sub="Compétitions, plans d'entraînement suivis" />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="vol">Volume actuel par semaine</label>
              <select id="vol" className="input" value={weeklyVolume} onChange={(e) => setWeeklyVolume(e.target.value)}>
                <option value="" disabled>Choisir</option>
                <option value="rien pour l'instant">Rien pour l&apos;instant</option>
                <option value="moins de 2 h">Moins de 2 h</option>
                <option value="2 à 4 h">2 à 4 h</option>
                <option value="4 à 6 h">4 à 6 h</option>
                <option value="plus de 6 h">Plus de 6 h</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="target">{goal === "aucune" ? "Ton objectif" : "Ton chrono ou ta visée"} <span className="font-normal text-ink/50">(facultatif)</span></label>
              <input id="target" className="input" value={goalTarget} onChange={(e) => setGoalTarget(e.target.value)}
                placeholder={goal === "aucune" ? "Ex. bouger trois fois par semaine sans douleur" : isMarathon ? "Ex. finir, moins de 4 h" : "Ex. finir, top 100"} />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="firstName">Ton prénom <span className="font-normal text-ink/50">(facultatif)</span></label>
            <input id="firstName" className="input" value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" />
          </div>
        </section>
      )}

      {step === 1 && (
        <section className="space-y-5">
          <h1 className="font-display text-3xl font-bold text-bark">Combien de temps as-tu chaque jour ?</h1>
          <p className="text-ink/75">Indique le temps que tu peux vraiment y consacrer, trajet compris. Le coach ne dépassera pas.{!daysTouched && " On a prérempli d'après le volume que tu as indiqué : ajuste librement."}</p>
          <div className="space-y-2">
            {DAYS.map(([key, label]) => (
              <div key={key} className="flex items-center justify-between gap-3 rounded-xl border border-bark/15 bg-white px-4 py-2">
                <span className="font-medium">{label}</span>
                <select aria-label={`Temps disponible le ${label}`} className="rounded-lg border border-bark/20 px-3 py-2"
                  value={days[key]} onChange={(e) => { setDaysTouched(true); setDays({ ...days, [key]: Number(e.target.value) }); }}>
                  {MINUTES.map((m) => <option key={m} value={m}>{m === 0 ? "Repos" : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, "0")}` : ""}`}</option>)}
                </select>
              </div>
            ))}
          </div>
          <p className="text-sm text-ink/60">Total : {Math.floor(totalMin / 60)} h{totalMin % 60 ? ` ${String(totalMin % 60).padStart(2, "0")}` : ""} par semaine.</p>
          <div>
            <label className="label" htmlFor="longDay">Jour préféré pour la séance la plus longue</label>
            <select id="longDay" className="input" value={effectiveLongDay} onChange={(e) => setLongDay(e.target.value as Day)} disabled={!activeDays.length}>
              {activeDays.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
            {days[longDay] === 0 && activeDays.length > 0 && (
              <p className="mt-1 text-xs text-ink/60">Le {DAYS.find(([k]) => k === longDay)?.[1].toLowerCase()} est un jour de repos : on a choisi le {DAYS.find(([k]) => k === effectiveLongDay)?.[1].toLowerCase()}, change-le si tu préfères.</p>
            )}
          </div>
          <div>
            <label className="label" htmlFor="notes">Horaires ou contraintes à connaître <span className="font-normal text-ink/50">(facultatif)</span></label>
            <textarea id="notes" className="input min-h-24" value={notes} onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex. je ne peux courir qu'après 19 h en semaine, en déplacement du 15 au 20 janvier." />
          </div>
        </section>
      )}

      {step === 2 && (
        <section className="space-y-5">
          <h1 className="font-display text-3xl font-bold text-bark">Ton matériel et ton terrain</h1>
          <div>
            <p className="label">Pour enregistrer tes séances</p>
            <div className="grid gap-2 sm:grid-cols-3">
              <Choice active={watch === "montre"} onClick={() => setWatch("montre")} title="Une montre GPS" sub="Garmin, Coros, Suunto, Polar..." />
              <Choice active={watch === "telephone"} onClick={() => setWatch("telephone")} title="Mon téléphone" sub="Strava ou une autre app" />
              <Choice active={watch === "aucun"} onClick={() => setWatch("aucun")} title="Rien pour l'instant" />
            </div>
          </div>
          <div className="space-y-2">
            <Toggle checked={homeTrainer} onChange={setHomeTrainer} label="J'ai un home trainer" />
            <Toggle checked={treadmill} onChange={setTreadmill} label="J'ai accès à un tapis de course" />
            <Toggle checked={closedCircuit} onChange={setClosedCircuit} label="J'ai une piste ou un circuit fermé à proximité" />
          </div>
          <div>
            <label className="label" htmlFor="hills">Des côtes près de chez toi ?</label>
            <select id="hills" className="input" value={hills} onChange={(e) => setHills(e.target.value as OnboardingInput["hills"])}>
              <option value="aucun">Non, c&apos;est tout plat</option>
              <option value="un_peu">Quelques côtes</option>
              <option value="beaucoup">Oui, du vrai dénivelé</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="club">Séances régulières déjà prévues <span className="font-normal text-ink/50">(facultatif)</span></label>
            <input id="club" className="input" value={clubSessions} onChange={(e) => setClubSessions(e.target.value)} placeholder="Ex. fractionné le mercredi à 19 h 30, sortie vélo avec des amis le dimanche" />
          </div>
          <label className="flex cursor-pointer gap-3 rounded-xl border border-bark/15 bg-white p-4 text-sm">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-bark" />
            <span>
              J&apos;accepte que GritGrove lise mes données d&apos;entraînement et de santé (fréquence cardiaque, sommeil, forme) sur intervals.icu
              pour me coacher. Elles sont analysées par le modèle d&apos;IA Claude d&apos;Anthropic (États-Unis) et ne sont jamais revendues. Je peux
              retirer cet accord à tout moment. <Link href="/confidentialite" target="_blank" className="underline">En savoir plus</Link>
            </span>
          </label>
        </section>
      )}

      {error && (
        <div className="mt-4 text-sm text-rust-dark">
          <p>{error}</p>
          <button type="button" className="mt-2 font-semibold underline" onClick={() => window.location.reload()}>Recharger la page</button>
        </div>
      )}

      <div className="mt-8 flex items-center justify-between gap-3">
        {step > 0 ? <button type="button" className="btn-ghost" onClick={() => setStep(step - 1)}>Retour</button> : <span />}
        {step < 2 ? (
          <button type="button" className="btn-primary" disabled={!canNext} onClick={() => { if (step === 0 && !daysTouched) setDays(daysFor(weeklyVolume)); setStep(step + 1); }}>Continuer</button>
        ) : (
          <button type="button" className="btn-primary" disabled={!canNext || pending} onClick={submit}>
            {pending ? "Enregistrement..." : "C'est parti"}
          </button>
        )}
      </div>
    </div>
  );
}
