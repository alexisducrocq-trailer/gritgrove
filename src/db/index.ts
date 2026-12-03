import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

type DB = PostgresJsDatabase<typeof schema>;
const g = globalThis as unknown as { __db?: DB };

function getDb(): DB {
  if (g.__db) return g.__db;
  const url = process.env.DATABASE_URL ?? process.env.POSTGRESQL_ADDON_URI;
  if (!url) throw new Error("DATABASE_URL (ou POSTGRESQL_ADDON_URI) manquant");
  g.__db = drizzle(postgres(url, { max: 5 }), { schema });
  return g.__db;
}

// Connexion ouverte au premier usage (le build Next.js n'a pas besoin de la base).
export const db = new Proxy({} as DB, {
  get: (_t, prop) => Reflect.get(getDb(), prop),
});
export { schema };
