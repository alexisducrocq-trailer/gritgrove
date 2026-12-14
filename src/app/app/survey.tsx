import { saveSurvey } from "./actions";

const OPTIONS = [["tres", "Très déçu"], ["un_peu", "Un peu déçu"], ["pas", "Pas déçu"]] as const;

/** Questionnaire court proposé après deux semaines d'usage. */
export function SurveyCard() {
  return (
    <form action={saveSurvey} className="card space-y-4 border-2 border-peach">
      <div>
        <p className="font-semibold text-bark">Deux semaines ensemble : tu en penses quoi ?</p>
        <p className="text-sm text-ink/70">Trois questions, une minute. Alexis lit chaque réponse pour améliorer GritGrove.</p>
      </div>
      <fieldset>
        <legend className="label">Si GritGrove disparaissait demain, tu serais...</legend>
        <div className="flex flex-wrap gap-2">
          {OPTIONS.map(([v, l]) => (
            <label key={v} className="flex cursor-pointer items-center gap-2 rounded-full border border-bark/15 bg-white px-3 py-1.5 text-sm has-[:checked]:border-rust has-[:checked]:bg-rust has-[:checked]:text-white">
              <input type="radio" name="disappointment" value={v} className="sr-only" required />{l}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label className="label" htmlFor="survey-helps">Qu&apos;est-ce qui t&apos;aide le plus ?</label>
        <textarea id="survey-helps" name="helps" className="input min-h-20" placeholder="Ex. Avoir mes séances déjà prêtes dans ma montre." />
      </div>
      <div>
        <label className="label" htmlFor="survey-missing">Qu&apos;est-ce qui te freine ou te manque ?</label>
        <textarea id="survey-missing" name="missing" className="input min-h-20" placeholder="Ex. Je ne sais pas quoi faire quand je rate une séance." />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-primary" name="mode" value="send">Envoyer</button>
        <button className="text-sm text-ink/60 underline" name="mode" value="later" formNoValidate>Plus tard</button>
        <button className="text-sm text-ink/60 underline" name="mode" value="never" formNoValidate>Non merci</button>
      </div>
    </form>
  );
}
