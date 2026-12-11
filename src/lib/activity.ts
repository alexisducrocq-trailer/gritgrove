import "server-only";
import { sql } from "drizzle-orm";
import { db, schema } from "@/db";

/** Note une action de l'utilisateur (sert au rappel du vendredi). Écrit au plus une fois par heure. */
export async function touchActivity(userId: string) {
  await db.update(schema.users).set({ lastActiveAt: new Date() })
    .where(sql`${schema.users.id} = ${userId} and ${schema.users.lastActiveAt} < now() - interval '1 hour'`);
}
