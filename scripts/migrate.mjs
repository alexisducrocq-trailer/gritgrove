// Applique les migrations Drizzle au démarrage (hook CC_PRE_RUN_HOOK chez Clever Cloud).
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

const url = process.env.DATABASE_URL ?? process.env.POSTGRESQL_ADDON_URI;
if (!url) { console.error("DATABASE_URL manquant"); process.exit(1); }
const sql = postgres(url, { max: 1 });
await migrate(drizzle(sql), { migrationsFolder: "./drizzle" });
await sql.end();
console.log("Migrations appliquées");
