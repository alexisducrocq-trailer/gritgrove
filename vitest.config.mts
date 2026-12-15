import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // « server-only » refuse d'être chargé hors du serveur Next.js : neutralisé pour les tests.
      "server-only": fileURLToPath(new URL("./tests/helpers/empty.ts", import.meta.url)),
    },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
    fileParallelism: false,
    // Les tests de connexion calculent beaucoup d'empreintes scrypt (lentes exprès) : marge pour les machines de GitHub.
    testTimeout: 20_000,
  },
});
