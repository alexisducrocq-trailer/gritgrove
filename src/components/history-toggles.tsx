import { GuideStep, GuideSteps, Ui } from "./guide-layout";
import { Toggle } from "./toggle";

const Settings = () => <a href="https://intervals.icu/settings" target="_blank" rel="noopener" className="underline">les réglages d&apos;intervals.icu</a>;

/** Importer son historique, un volet par marque. Partagé entre la FAQ et le guide récapitulatif. */
export function HistoryToggles() {
  return (
    <div className="space-y-3 print:space-y-2">
      <Toggle id="garmin" title="Garmin" hint="Une archive complète, un lien à coller">
        <GuideSteps>
          <GuideStep>Relie Garmin à intervals.icu dans <Settings />, partie <Ui>Connections</Ui>.</GuideStep>
          <GuideStep>Demande l&apos;export de tes données sur <a href="https://www.garmin.com/en-US/account/datamanagement/exportdata/" target="_blank" rel="noopener" className="underline">la page dédiée de Garmin</a>.</GuideStep>
          <GuideStep>Attends l&apos;email « Action requise : téléchargez vos données ». Il peut mettre plusieurs jours à arriver, et <strong>son lien expire au bout de 3 jours</strong>.</GuideStep>
          <GuideStep>Copie le lien du bouton <Ui>Télécharger</Ui>, sans télécharger le fichier : clic droit sur ordinateur, appui long sur téléphone.</GuideStep>
          <GuideStep>Dans les réglages d&apos;intervals.icu, clique sur <Ui>Import All Garmin Data</Ui>, colle le lien dans <Ui>Link to history file</Ui> et lance l&apos;import.</GuideStep>
        </GuideSteps>
        <p>Garde ce lien pour toi : il donne accès à toutes tes données Garmin. Si intervals.icu le refuse, il a sans doute expiré, refais une demande.</p>
      </Toggle>

      <Toggle id="coros" title="Coros" hint="Téléchargement par dates, ou export de tous tes fichiers">
        <GuideSteps>
          <GuideStep>Relie Coros à intervals.icu dans <Settings />, partie <Ui>Connections</Ui>.</GuideStep>
          <GuideStep>Dans le cadre Coros, clique sur <Ui>Download old data</Ui>. Essaie d&apos;abord un seul mois, puis remonte dans le temps.</GuideStep>
        </GuideSteps>
        <p className="font-semibold text-ink">S&apos;il manque des séances</p>
        <GuideSteps>
          <GuideStep>Sur un ordinateur, connecte-toi au <a href="https://t.coros.com/admin/views/dash-board" target="_blank" rel="noopener" className="underline">Training Hub de Coros</a> et ouvre <Ui>Activity List</Ui>.</GuideStep>
          <GuideStep>Clique sur <Ui>Export Data</Ui>, choisis <Ui>.FIT</Ui> et indique ton adresse email pour recevoir les fichiers.</GuideStep>
          <GuideStep><Depot /></GuideStep>
        </GuideSteps>
      </Toggle>

      <Toggle id="wahoo" title="Wahoo" hint="Téléchargement par dates, ou fichiers du compteur">
        <GuideSteps>
          <GuideStep>Relie Wahoo à intervals.icu dans <Settings />, partie <Ui>Connections</Ui>, avec le compte qui contient tes sorties.</GuideStep>
          <GuideStep>Dans le cadre Wahoo, clique sur <Ui>Download old data</Ui> et choisis les dates. Si aucune activité n&apos;est trouvée, vérifie que tu as relié le bon compte.</GuideStep>
        </GuideSteps>
        <p className="font-semibold text-ink">S&apos;il manque des séances</p>
        <p>Nous n&apos;avons pas trouvé d&apos;export complet chez Wahoo. Il reste les fichiers encore présents sur ton compteur :</p>
        <GuideSteps>
          <GuideStep>Branche le compteur à un ordinateur et copie les fichiers .fit de tes sorties.</GuideStep>
          <GuideStep><Depot /></GuideStep>
        </GuideSteps>
      </Toggle>
    </div>
  );
}

function Depot() {
  return (
    <>
      Rassemble les fichiers dans un zip. Dans intervals.icu, ouvre le calendrier (pas la vue en liste), clique sur <Ui>Upload</Ui> et dépose
      le zip. S&apos;il est refusé, fais-en plusieurs plus petits.
    </>
  );
}
