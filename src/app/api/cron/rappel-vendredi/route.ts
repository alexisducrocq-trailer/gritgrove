import { timingSafeEqual } from "node:crypto";
import { sendFridayReminders } from "@/lib/reminders";

export const dynamic = "force-dynamic";

function authorized(req: Request) {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get("x-cron-secret") ?? "";
  if (!secret || given.length !== secret.length) return false;
  return timingSafeEqual(Buffer.from(given), Buffer.from(secret));
}

export async function POST(req: Request) {
  if (!authorized(req)) return new Response("Non autorisé", { status: 401 });
  const force = new URL(req.url).searchParams.get("force") === "1";
  const result = await sendFridayReminders({ force });
  console.log("[rappel]", JSON.stringify(result));
  return Response.json(result);
}
