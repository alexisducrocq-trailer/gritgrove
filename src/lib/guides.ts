/** Guides publics, lisibles sans compte. Sert à la page /guides et au plan du site. */
export const GUIDES = [
  {
    href: "/guides/importer-historique-garmin",
    title: "Importer tout ton historique Garmin en une fois",
    description: "Le chemin le plus simple si tu as une montre Garmin : une archive, un lien à coller, et tes années de séances sont là.",
    updated: "2026-12-23",
  },
  {
    href: "/guides/importer-historique-coros-wahoo",
    title: "Importer ton historique Coros ou Wahoo",
    description: "Télécharger tes anciennes séances depuis intervals.icu, ou déposer tes fichiers en une fois.",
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
