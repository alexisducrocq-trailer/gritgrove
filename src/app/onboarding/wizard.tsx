"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { saveOnboarding, type OnboardingInput } from "./actions";
import { onboardingSteps, type Goal, type StepId } from "./steps";
import { readNumber, toInt, toNumber } from "./numbers";
import { TRI_FORMATS } from "@/lib/triathlon";

const DAYS = [
  ["lun", "Lundi"], ["mar", "Mardi"], ["mer", "Mercredi"], ["jeu", "Jeudi"],
  ["ven", "Vendredi"], ["sam", "Samedi"], ["dim", "Dimanche"],
] as const;
type Day = (typeof DAYS)[number][0];
type Days = Record<Day, number | null>;
const NO_DAYS: Days = { lun: null, mar: null, mer: null, jeu: null, ven: null, sam: null, dim: null };
const MINUTES = [0, 30, 45, 60, 75, 90, 120, 150, 180, 240];
const DRAFT_KEY = "gg_onboarding_brouillon";

type Sport = OnboardingInput["sport"];
const SPORTS: [Sport, string][] = [
  ["course", "Course sur route"], ["trail", "Trail"], ["marche", "Marche, marche nordique"], ["velo", "Vélo"],
  ["triathlon", "Triathlon"], ["natation", "Natation"], ["autre", "Autre"],
];
const VOLUMES: [string, string][] = [
  ["rien pour l'instant", "Rien pour l'instant"], ["moins de 2 h", "Moins de 2 h"], ["2 à 4 h", "2 à 4 h"],
  ["4 à 6 h", "4 à 6 h"], ["plus de 6 h", "Plus de 6 h"],
];
/** Parcours /paris : la course est déjà renseignée, l'athlète peut tout modifier. */
const PARIS = { name: "Marathon de Paris", date: "2027-04-04", distance: "42,195" };

export type Initial = Partial<OnboardingInput> & { goalChoice?: Goal };

function Choice({ active, onClick, title, sub }: { active: boolean; onClick: () => void; title: string; sub?: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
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

function Question({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-5">
      <div>
        <h1 className="font-display text-3xl font-bold text-bark">{title}</h1>
        {hint && <p className="mt-2 text-ink/75">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

const Optional = () => <span className="font-normal text-ink/50">(facultatif)</span>;

const showElevationFor = (sport: Sport) => sport !== "course" && sport !== "natation";

export function Wizard({ initial, parcours }: { initial: Initial; parcours: "paris" | "general" }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const fromParis = !initial.goalChoice && parcours === "paris";
  const [goal, setGoal] = useState<Goal | null>(initial.goalChoice ?? (fromParis ? "course" : null));
  const [goalName, setGoalName] = useState(initial.goalChoice === "course" ? initial.goalName ?? "" : fromParis ? PARIS.name : "");
  const [goalDate, setGoalDate] = useState(initial.goalChoice === "course" ? initial.goalDate ?? "" : fromParis ? PARIS.date : "");
  const [goalDistance, setGoalDistance] = useState(initial.goalChoice === "course" && initial.goalDistanceKm ? String(initial.goalDistanceKm).replace(".", ",") : fromParis ? PARIS.distance : "");
  const [goalElevation, setGoalElevation] = useState(initial.goalChoice === "course" && initial.goalElevationM != null ? String(initial.goalElevationM) : "");
  // Triathlon : un format au lieu d'une distance. « autre » ouvre un champ libre.
  const knownFormat = !initial.goalFormat || TRI_FORMATS.some(([k]) => k === initial.goalFormat);
  const [goalFormat, setGoalFormat] = useState(knownFormat ? initial.goalFormat ?? "" : "autre");
  const [goalFormatDetail, setGoalFormatDetail] = useState(knownFormat ? "" : initial.goalFormat ?? "");
  const [sport, setSport] = useState<Sport | null>(initial.sport ?? (fromParis ? "course" : null));
  const [sportDetail, setSportDetail] = useState(initial.sportDetail ?? "");
  const [experience, setExperience] = useState<OnboardingInput["experience"] | null>(initial.experience ?? null);
  const [weeklyVolume, setWeeklyVolume] = useState(initial.weeklyVolume ?? "");
  const [goalTarget, setGoalTarget] = useState(initial.goalTarget ?? "");

  // Pas de préremplissage : l'athlète indique lui-même le temps qu'il a vraiment.
  const [days, setDays] = useState<Days>({ ...NO_DAYS, ...(initial.days as Record<Day, number> | undefined) });
  const [notes, setNotes] = useState(initial.availabilityNotes ?? "");

  const [watch, setWatch] = useState<OnboardingInput["watch"] | null>(initial.watch ?? null);
  const [homeTrainer, setHomeTrainer] = useState(initial.homeTrainer ?? false);
  const [treadmill, setTreadmill] = useState(initial.treadmill ?? false);
  const [hills, setHills] = useState<OnboardingInput["hills"]>(initial.hills ?? "un_peu");
  const [closedCircuit, setClosedCircuit] = useState(initial.closedCircuit ?? false);
  const [clubSessions, setClubSessions] = useState(initial.clubSessions ?? "");
  const [firstName, setFirstName] = useState(initial.firstName ?? "");
  const [consent, setConsent] = useState(false);

  const steps = onboardingSteps(goal);
  const [stepId, setStepId] = useState<StepId>(steps[0]);
  const index = Math.max(0, steps.indexOf(stepId));
  const current = steps[index];

  // Brouillon local : une pause, un rechargement ou une nouvelle version du site ne fait rien perdre.
  const snapshot = { stepId, firstName, goal, goalName, goalDate, goalDistance, goalElevation, goalFormat, goalFormatDetail, sport, sportDetail, goalTarget, experience, weeklyVolume, days, notes, watch, homeTrainer, treadmill, hills, closedCircuit, clubSessions };
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const d = JSON.parse(raw) as Partial<typeof snapshot>;
      /* eslint-disable react-hooks/set-state-in-effect -- restauration unique du brouillon après hydratation */
      // Anciens brouillons : « paris » et « autre » sont devenus « course ».
      const g = d.goal as string | null | undefined;
      const goalDraft: Goal | null | undefined = g === "paris" || g === "autre" ? "course" : (g as Goal | null | undefined);
      if (goalDraft !== undefined) setGoal(goalDraft);
      if (d.firstName !== undefined) setFirstName(d.firstName);
      if (d.goalName !== undefined) setGoalName(d.goalName);
      if (d.goalDate !== undefined) setGoalDate(d.goalDate);
      if (d.sport !== undefined) setSport(d.sport);
      if (d.goalTarget !== undefined) setGoalTarget(d.goalTarget);
      if (d.sportDetail !== undefined) setSportDetail(d.sportDetail);
      if (d.goalDistance !== undefined) setGoalDistance(d.goalDistance);
      if (d.goalElevation !== undefined) setGoalElevation(d.goalElevation);
      if (d.goalFormat !== undefined) setGoalFormat(d.goalFormat);
      if (d.goalFormatDetail !== undefined) setGoalFormatDetail(d.goalFormatDetail);
      if (d.experience !== undefined) setExperience(d.experience);
      if (d.weeklyVolume !== undefined) setWeeklyVolume(d.weeklyVolume);
      if (d.days) setDays({ ...NO_DAYS, ...d.days });
      if (d.notes !== undefined) setNotes(d.notes);
      if (d.watch !== undefined) setWatch(d.watch);
      if (d.homeTrainer !== undefined) setHomeTrainer(d.homeTrainer);
      if (d.treadmill !== undefined) setTreadmill(d.treadmill);
      if (d.hills) setHills(d.hills);
      if (d.closedCircuit !== undefined) setClosedCircuit(d.closedCircuit);
      if (d.clubSessions !== undefined) setClubSessions(d.clubSessions);
      if (d.stepId && onboardingSteps(goalDraft ?? null).includes(d.stepId)) setStepId(d.stepId);
      /* eslint-enable react-hooks/set-state-in-effect */
    } catch { /* stockage indisponible : on continue sans brouillon */ }
  }, []);
  const snapshotJson = JSON.stringify(snapshot);
  useEffect(() => {
    if (!restored.current) return;
    try { localStorage.setItem(DRAFT_KEY, snapshotJson); } catch { /* ignore */ }
  }, [snapshotJson]);
  // Chaque nouvelle question s'affiche en haut de l'écran (utile sur téléphone).
  useEffect(() => { window.scrollTo({ top: 0 }); }, [stepId]);

  const totalMin = Object.values(days).reduce<number>((a, b) => a + (b ?? 0), 0);
  const missingDays = DAYS.filter(([k]) => days[k] === null).length;
  const isMarathon = /marathon/i.test(goalName);
  const showElevation = sport !== null && showElevationFor(sport);
  const isTri = sport === "triathlon";
  const distanceUnclear = !isTri && readNumber(goalDistance) === "ambigu";
  const elevationUnclear = showElevation && readNumber(goalElevation) === "ambigu";
  const isLast = index === steps.length - 1;

  function goNext(list: StepId[] = steps) {
    const i = list.indexOf(current);
    if (i < list.length - 1) setStepId(list[i + 1]);
  }
  function goBack() {
    if (index > 0) setStepId(steps[index - 1]);
  }
  /** Choix simple : on enregistre la réponse et on passe tout de suite à la question suivante. */
  function pick(apply: () => void, list: StepId[] = steps) {
    apply();
    goNext(list);
  }

  const canNext: Record<StepId, boolean> = {
    objectif: goal !== null,
    course: Boolean(goalName.trim() && goalDate) && !distanceUnclear && !elevationUnclear,
    sport: sport !== null && (sport !== "autre" || sportDetail.trim() !== ""),
    niveau: experience !== null,
    volume: weeklyVolume !== "",
    visee: true,
    dispos: missingDays === 0 && totalMin > 0,
    montre: watch !== null,
    terrain: true,
    fin: consent,
  };

  function submit() {
    if (!goal || !sport || !experience || !watch) return;
    setError(null);
    const input: OnboardingInput = {
      firstName: firstName || undefined,
      sport,
      goalName: goal === "course" ? goalName : undefined,
      goalDate: goal === "course" ? goalDate : "",
      goalTarget: goalTarget || undefined,
      sportDetail: sport === "autre" ? sportDetail || undefined : undefined,
      goalDistanceKm: goal === "course" && !isTri ? toNumber(goalDistance) : undefined,
      goalFormat: goal === "course" && isTri ? (goalFormat === "autre" ? goalFormatDetail : goalFormat) || undefined : undefined,
      goalElevationM: goal === "course" && showElevation ? toInt(goalElevation) : undefined,
      experience, weeklyVolume,
      days: Object.fromEntries(DAYS.map(([k]) => [k, days[k] ?? 0])) as Record<Day, number>,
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

  // Questions à choix simple : la suivante arrive dès le clic, pas besoin du bouton Continuer.
  const autoAdvance = current === "objectif" || current === "niveau" || current === "volume" || current === "montre" || (current === "sport" && sport !== "autre");
  const optional = current === "visee" || current === "terrain";
  const progress = Math.round(((index + 1) / steps.length) * 100);

  return (
    <div>
      <div className="mb-8">
        <div className="mb-2 flex items-center justify-between text-sm text-ink/60">
          <span>Question {index + 1} sur {steps.length}</span>
          {index === 0 && <span>environ 3 minutes</span>}
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-bark/10" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} aria-label="Avancement">
          <div className="h-full rounded-full bg-rust transition-all duration-300" style={{ width: `${progress}%` }} />
        </div>
      </div>

      {current === "objectif" && (
        <Question title="Quel est ton objectif ?" hint="Ton coach construit ton plan autour de ta réponse.">
          <div className="space-y-3">
            <Choice active={goal === "course"} onClick={() => pick(() => setGoal("course"), onboardingSteps("course"))} title="Préparer une course" sub="Route, trail, vélo, triathlon... avec une date en vue" />
            <Choice active={goal === "aucune"} onClick={() => pick(() => setGoal("aucune"), onboardingSteps("aucune"))} title="M'entraîner régulièrement et progresser" sub="Sans course prévue pour l'instant" />
          </div>
        </Question>
      )}

      {current === "course" && (
        <Question title="Quelle course prépares-tu ?">
          <div className="space-y-3">
            <div>
              <label className="label" htmlFor="goalName">Nom de la course</label>
              <input id="goalName" className="input" value={goalName} onChange={(e) => setGoalName(e.target.value)} placeholder="Ex. Semi de Lille, UTMB OCC" />
            </div>
            <div>
              <label className="label" htmlFor="goalDate">Date</label>
              <input id="goalDate" type="date" className="input" value={goalDate} onChange={(e) => setGoalDate(e.target.value)} />
            </div>
            {isTri ? (
              <div>
                <label className="label" htmlFor="goalFormat">Format <Optional /></label>
                <select id="goalFormat" className="input" value={goalFormat} onChange={(e) => setGoalFormat(e.target.value)}>
                  <option value="">Je ne sais pas encore</option>
                  {TRI_FORMATS.map(([k, name, distances]) => <option key={k} value={k}>{name} : {distances}</option>)}
                  <option value="autre">Autre format</option>
                </select>
                {goalFormat === "autre" && (
                  <input aria-label="Distances de natation, vélo et course" className="input mt-2" maxLength={80} value={goalFormatDetail} onChange={(e) => setGoalFormatDetail(e.target.value)} placeholder="Ex. 1 km de natation, 30 km de vélo, 8 km de course" />
                )}
              </div>
            ) : (
              <div>
                <label className="label" htmlFor="goalDistance">Distance en km <Optional /></label>
                <input id="goalDistance" className="input" inputMode="decimal" value={goalDistance} onChange={(e) => setGoalDistance(e.target.value)} placeholder="Ex. 21,1" aria-invalid={distanceUnclear} />
                {distanceUnclear && <p role="alert" className="mt-1 text-sm text-rust-dark">Écris une seule distance, en kilomètres. Par exemple 21,1.</p>}
              </div>
            )}
            {showElevation && (
              <div>
                <label className="label" htmlFor="goalElevation">Dénivelé positif en m <Optional /></label>
                <input id="goalElevation" className="input" inputMode="numeric" value={goalElevation} onChange={(e) => setGoalElevation(e.target.value)} placeholder="Ex. 1500" aria-invalid={elevationUnclear} />
                {elevationUnclear && <p role="alert" className="mt-1 text-sm text-rust-dark">Écris un seul nombre, en mètres. Par exemple 1500.</p>}
              </div>
            )}
          </div>
        </Question>
      )}

      {current === "sport" && (
        <Question title={goal === "course" ? "Dans quel sport ?" : "Quel est ton sport principal ?"}>
          <div className="space-y-2">
            {SPORTS.map(([k, label]) => (
              <Choice key={k} active={sport === k} title={label}
                onClick={() => (k === "autre" ? setSport("autre") : pick(() => setSport(k)))} />
            ))}
          </div>
          {sport === "autre" && (
            <div>
              <label className="label" htmlFor="sportDetail">Lequel ?</label>
              <input id="sportDetail" className="input" autoFocus value={sportDetail} onChange={(e) => setSportDetail(e.target.value)} placeholder="Ex. ski de fond, aviron" />
            </div>
          )}
        </Question>
      )}

      {current === "niveau" && (
        <Question title="Où en es-tu ?">
          <div className="space-y-3">
            <Choice active={experience === "debutant"} onClick={() => pick(() => setExperience("debutant"))} title="Je débute" sub="Peu ou pas de sport d'endurance régulier" />
            <Choice active={experience === "premier_marathon"} onClick={() => pick(() => setExperience("premier_marathon"))} title="Je pratique" sub="Régulièrement, sans plan structuré" />
            <Choice active={experience === "confirme"} onClick={() => pick(() => setExperience("confirme"))} title="Confirmé" sub="Compétitions, plans d'entraînement suivis" />
          </div>
        </Question>
      )}

      {current === "volume" && (
        <Question title="Combien de temps t'entraînes-tu par semaine en ce moment ?" hint="En moyenne sur le dernier mois, tous sports d'endurance confondus.">
          <div className="space-y-2">
            {VOLUMES.map(([k, label]) => <Choice key={k} active={weeklyVolume === k} title={label} onClick={() => pick(() => setWeeklyVolume(k))} />)}
          </div>
        </Question>
      )}

      {current === "visee" && (
        <Question title={goal === "course" ? "Quel chrono ou quelle visée ?" : "Qu'aimerais-tu en retirer ?"} hint="Facultatif. Tu peux passer si tu ne sais pas encore.">
          <input id="target" aria-label={goal === "course" ? "Ton chrono ou ta visée" : "Ton objectif"} className="input" value={goalTarget} onChange={(e) => setGoalTarget(e.target.value)}
            placeholder={goal === "aucune" ? "Ex. bouger trois fois par semaine sans douleur" : isMarathon ? "Ex. finir, moins de 4 h" : "Ex. finir, top 100"} />
        </Question>
      )}

      {current === "dispos" && (
        <Question title="Combien de temps as-tu chaque jour ?"
          hint="Pour chaque jour, indique le temps que tu peux vraiment y consacrer, trajet compris. Le coach ne dépassera pas et placera ta séance la plus longue le jour où tu as le plus de temps.">
          <div className="space-y-2">
            {DAYS.map(([key, label]) => (
              <div key={key} className="flex items-center justify-between gap-3 rounded-xl border border-bark/15 bg-white px-4 py-2">
                <span className="font-medium">{label}</span>
                <select aria-label={`Temps disponible le ${label}`} className="rounded-lg border border-bark/20 px-3 py-2"
                  value={days[key] ?? ""} onChange={(e) => setDays({ ...days, [key]: Number(e.target.value) })}>
                  <option value="" disabled>Choisir</option>
                  {MINUTES.map((m) => <option key={m} value={m}>{m === 0 ? "Repos" : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, "0")}` : ""}`}</option>)}
                </select>
              </div>
            ))}
          </div>
          {missingDays > 0
            ? <p className="text-sm text-ink/60">{missingDays === 1 ? "Il reste 1 jour à renseigner." : `Il reste ${missingDays} jours à renseigner.`}</p>
            : <p className="text-sm text-ink/60">Total : {Math.floor(totalMin / 60)} h{totalMin % 60 ? ` ${String(totalMin % 60).padStart(2, "0")}` : ""} par semaine.</p>}
          <div>
            <label className="label" htmlFor="notes">Horaires ou contraintes à connaître <Optional /></label>
            <textarea id="notes" className="input min-h-20" value={notes} onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex. je ne peux courir qu'après 19 h en semaine, en déplacement du 15 au 20 janvier." />
          </div>
        </Question>
      )}

      {current === "montre" && (
        <Question title="Avec quoi enregistres-tu tes séances ?">
          <div className="space-y-3">
            <Choice active={watch === "montre"} onClick={() => pick(() => setWatch("montre"))} title="Une montre GPS" sub="Garmin, Coros, Suunto, Polar..." />
            <Choice active={watch === "telephone"} onClick={() => pick(() => setWatch("telephone"))} title="Mon téléphone" sub="Strava ou une autre app" />
            <Choice active={watch === "aucun"} onClick={() => pick(() => setWatch("aucun"))} title="Rien pour l'instant" />
          </div>
        </Question>
      )}

      {current === "terrain" && (
        <Question title="Ton terrain et ton matériel" hint="Le coach n'imagine que des séances que tu peux vraiment faire.">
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
            <label className="label" htmlFor="club">Séances régulières déjà prévues <Optional /></label>
            <input id="club" className="input" value={clubSessions} onChange={(e) => setClubSessions(e.target.value)} placeholder="Ex. fractionné le mercredi à 19 h 30, sortie vélo avec des amis le dimanche" />
          </div>
        </Question>
      )}

      {current === "fin" && (
        <Question title="Dernière étape" hint="Ensuite, ton coach prépare tout de suite ta première semaine, ça prend environ 30 secondes.">
          <div>
            <label className="label" htmlFor="firstName">Ton prénom <Optional /></label>
            <input id="firstName" className="input" value={firstName} onChange={(e) => setFirstName(e.target.value)} autoComplete="given-name" />
          </div>
          <label className="flex cursor-pointer gap-3 rounded-xl border border-bark/15 bg-white p-4 text-sm">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-bark" />
            <span>
              J&apos;accepte que GritGrove lise mes données d&apos;entraînement et de santé (fréquence cardiaque, sommeil, forme) sur intervals.icu
              pour me coacher. Elles sont analysées par le modèle d&apos;IA Claude d&apos;Anthropic (États-Unis) et ne sont jamais revendues. Je peux
              retirer cet accord à tout moment. <Link href="/confidentialite" target="_blank" className="underline">En savoir plus</Link>
            </span>
          </label>
        </Question>
      )}

      {error && (
        <div className="mt-4 text-sm text-rust-dark">
          <p>{error}</p>
          <button type="button" className="mt-2 font-semibold underline" onClick={() => window.location.reload()}>Recharger la page</button>
        </div>
      )}

      <div className="mt-8 flex items-center justify-between gap-3">
        {index > 0 ? <button type="button" className="btn-ghost" onClick={goBack}>Retour</button> : <span />}
        {isLast ? (
          <button type="button" className="btn-primary" disabled={!canNext.fin || pending} onClick={submit}>
            {pending ? "Enregistrement..." : "C'est parti"}
          </button>
        ) : (autoAdvance && !canNext[current]) ? <span /> : (
          <button type="button" className="btn-primary" disabled={!canNext[current]} onClick={() => goNext()}>
            {optional && current === "visee" && !goalTarget.trim() ? "Passer" : "Continuer"}
          </button>
        )}
      </div>
    </div>
  );
}
