/** Compte les séances d'une semaine (et non les jours) pour la carte d'accueil. */
type CountDay = { state: string; planned: number; done: number };

export function countSessions(week: CountDay[]) {
  let sessions = 0, done = 0, days = 0;
  for (const d of week) {
    if (d.state === "rest" || d.state === "proposed") continue;
    days++;
    // Une activité hors plan compte pour une ; une séance coupée en deux enregistrements aussi.
    const n = Math.max(1, d.planned);
    sessions += n;
    if (d.state === "done") done += Math.min(n, Math.max(1, d.done));
  }
  return { sessions, done, days };
}

/** « 8 séances prévues sur 6 jours, à partir du lun. 28 déc. » : pas de second point après une date abrégée. */
export function upcomingSentence(sessions: number, days: number, from: string) {
  const s = sessions > 1 ? "s" : "";
  return `${sessions} séance${s} prévue${s}${sessions > days ? ` sur ${days} jour${days > 1 ? "s" : ""}` : ""}, à partir du ${from}${from.endsWith(".") ? "" : "."}`;
}
