import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  // Identifiant de version : après un déploiement, un onglet resté ouvert se recharge au lieu d'appeler une ancienne action.
  // COMMIT_ID est fourni par Clever Cloud au build.
  deploymentId: process.env.COMMIT_ID || undefined,
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"] },
    },
  },
};

export default nextConfig;
