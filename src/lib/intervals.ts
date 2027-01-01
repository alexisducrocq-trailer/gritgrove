import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { decrypt, encrypt } from "./crypto";
import { APP_URL } from "./env";

// Surchargeable en local pour tester avec un faux serveur.
const API = process.env.INTERVALS_API_URL ?? "https://intervals.icu/api/v1";
export const INTERVALS_SCOPES = "ACTIVITY:READ,WELLNESS:READ,CALENDAR:WRITE,SETTINGS:READ";
export const EXTERNAL_PREFIX = "gritgrove-";

export class IntervalsAuthError extends Error {}

/** Le Client ID intervals.icu est un nombre : sinon la connexion en un clic n'est pas disponible. */
export function oauthReady(): boolean {
  return /^\d+$/.test(process.env.INTERVALS_CLIENT_ID ?? "");
}

export function oauthAuthorizeUrl(state: string): string {
  const p = new URLSearchParams({
    client_id: process.env.INTERVALS_CLIENT_ID ?? "",
    redirect_uri: `${APP_URL}/api/intervals/callback`,
    scope: INTERVALS_SCOPES,
    state,
  });
  return `https://intervals.icu/oauth/authorize?${p}`;
}

export async function exchangeOAuthCode(code: string) {
  const res = await fetch("https://intervals.icu/api/oauth/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.INTERVALS_CLIENT_ID ?? "",
      client_secret: process.env.INTERVALS_CLIENT_SECRET ?? "",
      code,
    }),
  });
  if (!res.ok) throw new Error(`Échange OAuth refusé (${res.status})`);
  return (await res.json()) as {
    access_token: string;
    scope?: string;
    athlete?: { id: string; name?: string };
  };
}

export async function saveConnection(userId: string, c: {
  method: "oauth" | "apikey"; athleteId: string; athleteName?: string | null; secret: string; scope?: string | null;
}) {
  const values = {
    userId, method: c.method, athleteId: c.athleteId, athleteName: c.athleteName ?? null,
    secretEnc: encrypt(c.secret), scope: c.scope ?? null, status: "ok", createdAt: new Date(),
  };
  await db.insert(schema.intervalsConnections).values(values)
    .onConflictDoUpdate({ target: schema.intervalsConnections.userId, set: values });
}

type Conn = typeof schema.intervalsConnections.$inferSelect;

export class IntervalsClient {
  constructor(private conn: Conn) {}

  static async forUser(userId: string): Promise<IntervalsClient | null> {
    const [conn] = await db.select().from(schema.intervalsConnections)
      .where(eq(schema.intervalsConnections.userId, userId));
    return conn && conn.status === "ok" ? new IntervalsClient(conn) : null;
  }

  /** Vérifie une clé API avant de l'enregistrer. */
  static async checkApiKey(athleteId: string, apiKey: string) {
    const c = new IntervalsClient({
      userId: "", method: "apikey", athleteId, athleteName: null, secretEnc: encrypt(apiKey),
      scope: null, status: "ok", createdAt: new Date(),
    });
    return c.athlete();
  }

  private get athletePath() {
    return this.conn.method === "oauth" ? "0" : this.conn.athleteId;
  }

  private headers(): HeadersInit {
    const secret = decrypt(this.conn.secretEnc);
    return this.conn.method === "oauth"
      ? { authorization: `Bearer ${secret}` }
      : { authorization: `Basic ${Buffer.from(`API_KEY:${secret}`).toString("base64")}` };
  }

  private async call<T>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await fetch(`${API}/athlete/${this.athletePath}${path}`, {
      ...init,
      headers: { ...this.headers(), "content-type": "application/json", ...(init.headers ?? {}) },
      cache: "no-store",
    });
    if (res.status === 401 || res.status === 403) {
      if (this.conn.userId) {
        await db.update(schema.intervalsConnections).set({ status: "expired" })
          .where(eq(schema.intervalsConnections.userId, this.conn.userId));
      }
      throw new IntervalsAuthError("Connexion intervals.icu expirée");
    }
    if (!res.ok) throw new Error(`intervals.icu ${res.status}: ${(await res.text()).slice(0, 300)}`);
    if (res.status === 204) return undefined as T;
    const text = await res.text();
    return (text ? JSON.parse(text) : undefined) as T;
  }

  athlete() {
    return this.call<IcuAthlete>("");
  }
  activities(oldest: string, newest: string) {
    return this.call<IcuActivity[]>(`/activities?oldest=${oldest}&newest=${newest}`);
  }
  wellness(oldest: string, newest: string) {
    return this.call<IcuWellness[]>(`/wellness?oldest=${oldest}&newest=${newest}`);
  }
  events(oldest: string, newest: string) {
    return this.call<IcuEvent[]>(`/events?oldest=${oldest}&newest=${newest}`);
  }
  /** Comme `events`, avec les cibles calculées en watts (`_power`) et la FTP utilisée (`ftp`) dans workout_doc. */
  resolvedEvents(oldest: string, newest: string) {
    return this.call<IcuEvent[]>(`/events?oldest=${oldest}&newest=${newest}&resolve=true`);
  }
  updateEvent(id: number, event: Partial<IcuEvent>) {
    return this.call<IcuEvent>(`/events/${id}`, { method: "PUT", body: JSON.stringify(event) });
  }
  upsertEvents(events: Partial<IcuEvent>[]) {
    return this.call<IcuEvent[]>(`/events/bulk?upsert=true`, { method: "POST", body: JSON.stringify(events) });
  }
  deleteEvent(id: number) {
    return this.call<void>(`/events/${id}`, { method: "DELETE" });
  }
}

export type IcuAthlete = { id: string; name?: string; sportSettings?: unknown[]; [k: string]: unknown };
export type IcuActivity = {
  id: string; start_date_local: string; type: string; name?: string;
  moving_time?: number; distance?: number; total_elevation_gain?: number;
  icu_training_load?: number; average_heartrate?: number; icu_average_watts?: number;
  icu_weighted_avg_watts?: number; pace?: number; icu_intensity?: number; icu_rpe?: number;
  /** Niveau d'énergie ressenti (« Feel »), 1 très fort à 5 très faible. */
  feel?: number;
  description?: string; [k: string]: unknown;
};
export type IcuWellness = {
  id: string; ctl?: number; atl?: number; rampRate?: number; restingHR?: number; hrv?: number;
  sleepSecs?: number; sleepScore?: number; weight?: number; fatigue?: number; soreness?: number;
  stress?: number; mood?: number; motivation?: number; readiness?: number; [k: string]: unknown;
};
export type IcuEvent = {
  id: number; category: string; start_date_local: string; type?: string; name?: string;
  description?: string; moving_time?: number; icu_training_load?: number; external_id?: string;
  paired_activity_id?: string | null; [k: string]: unknown;
};
