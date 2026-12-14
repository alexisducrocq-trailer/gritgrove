"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { isAdmin } from "@/lib/admin";

/** Suspend ou rétablit l'accès d'un compte au coach. */
export async function setBlocked(formData: FormData) {
  const me = await requireUser();
  if (!isAdmin(me.email)) throw new Error("forbidden");
  const userId = String(formData.get("userId") ?? "");
  const block = formData.get("block") === "1";
  if (!userId || userId === me.id) return;
  await db.update(schema.users).set({ blockedAt: block ? new Date() : null }).where(eq(schema.users.id, userId));
  if (block) await db.delete(schema.sessions).where(eq(schema.sessions.userId, userId));
  revalidatePath("/admin");
}
