/** Guides publics, lisibles sans compte. Sert à la page /guides et au plan du site. */
export const GUIDES = [
  {
    href: "/guides/importer-son-historique",
    title: "Importer ton historique Garmin, Coros ou Wahoo",
    description: "Récupérer tes anciennes séances en une fois, avec la marche à suivre pour chaque marque.",
    updated: "2026-12-23",
  },
  {
    href: "/guides/importer-historique-strava",
    title: "Importer tout ton historique Strava en une fois",
    description: "Demander ton archive à Strava, puis la charger dans intervals.icu avec un simple lien.",
    updated: "2026-12-23",
  },
  {
    href: "/guides/relier-ses-services",
    title: "Bien relier sa montre et ses applis de sport",
    description: "Les bons réflexes pour que tes séances circulent sans trou ni doublon entre ta montre, Strava et ton coach.",
    updated: "2026-12-23",
  },
] as const;

export function guideAt(href: (typeof GUIDES)[number]["href"]) {
  return GUIDES.find((g) => g.href === href)!;
}
