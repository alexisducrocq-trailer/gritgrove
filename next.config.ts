import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  // Identifiant de version : après un déploiement, un onglet resté ouvert se recharge au lieu d'appeler une ancienne action.
  // COMMIT_ID est fourni par Clever Cloud au build.
  deploymentId: process.env.COMMIT_ID || undefined,
  images: { unoptimized: true },
  // En-têtes de sécurité sur toutes les pages : HTTPS imposé au navigateur pendant un an,
  // interdiction d'afficher GritGrove dans la page d'un autre site (piège à clics),
  // pas de devinette du type de fichier, et adresse de la page jamais transmise en entier aux autres sites.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      // Une seule adresse pour le site : la connexion refuse les formulaires envoyés depuis « www »
      // (protection CSRF de Better Auth, origine différente de APP_URL), et les cookies n'y sont pas partagés.
      {
        source: "/:path*",
        has: [{ type: "host" as const, value: "www.gritgrove.fr" }],
        destination: "https://gritgrove.fr/:path*",
        permanent: true,
      },
      // Adresses présentes dans les premiers PDF envoyés, avant le regroupement des guides.
      ...["importer-historique-garmin", "importer-historique-coros-wahoo"].map((g) => ({
        source: `/guides/${g}`, destination: "/guides/importer-son-historique", permanent: true,
      })),
    ];
  },
  // La vérification TypeScript de la construction dépasse la mémoire de la petite machine Clever Cloud (XS, 1 Go)
  // et bloque la mise en ligne. Elle est faite avant, par « npm run typecheck », obligatoire sur chaque PR.
  typescript: { ignoreBuildErrors: true },
  // Même raison : sans cartes de source ni cache sur disque, la construction tient dans environ 650 Mo.
  experimental: {
    turbopackSourceMaps: process.env.NODE_ENV !== "production",
    turbopackFileSystemCacheForBuild: false,
  },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"] },
    },
  },
};

export default nextConfig;
