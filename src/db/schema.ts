import {
  boolean, real, pgTable, uuid, text, timestamp, integer, jsonb, date, index, bigint, uniqueIndex,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  consentHealthAt: timestamp("consent_health_at", { withTimezone: true }),
  consentVersion: text("consent_version"),
  lastActiveAt: timestamp("last_active_at", { withTimezone: true }).notNull().defaultNow(),
  lastReminderAt: timestamp("last_reminder_at", { withTimezone: true }),
  intervalsInviteAt: timestamp("intervals_invite_at", { withTimezone: true }), // relance « relie intervals.icu », envoyée une seule fois
  remindersEnabled: boolean("reminders_enabled").notNull().default(true),
  blockedAt: timestamp("blocked_at", { withTimezone: true }),
  // Champs attendus par Better Auth (src/lib/auth.ts). Le mot de passe est dans auth_accounts.
  name: text("name").notNull().default(""),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  // Anciennes colonnes de connexion maison : recopiées dans auth_accounts par la migration, plus lues par le code.
  passwordHash: text("password_hash"),
  passwordUpdatedAt: timestamp("password_updated_at", { withTimezone: true }),
  failedLogins: integer("failed_logins").notNull().default(0),
  loginLockedUntil: timestamp("login_locked_until", { withTimezone: true }),
});

// Tables de Better Auth (bibliothèque de connexion). Noms en français dans le code, format imposé par Better Auth.
export const authSessions = pgTable("auth_sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  token: text("token").notNull().unique(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("auth_sessions_user_idx").on(t.userId)]);

export const authAccounts = pgTable("auth_accounts", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  // « credential » : email + mot de passe (empreinte scrypt dans password).
  providerId: text("provider_id").notNull(),
  accountId: text("account_id").notNull(),
  password: text("password"),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
  scope: text("scope"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("auth_accounts_user_idx").on(t.userId)]);

// Liens magiques et de réinitialisation (jetons à usage unique).
export const authVerifications = pgTable("auth_verifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("auth_verifications_identifier_idx").on(t.identifier)]);

// Compteurs de la limite d'essais par adresse IP (clé = IP + page visée), purgés automatiquement.
export const authRateLimits = pgTable("auth_rate_limits", {
  id: uuid("id").primaryKey().defaultRandom(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});

// Événements de connexion comptés par adresse email (empreinte SHA-256, jamais l'adresse en clair) :
// essais de mot de passe manqués et emails envoyés. Gardés 24 heures.
export const authEvents = pgTable("auth_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  key: text("key").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("auth_events_key_idx").on(t.key, t.createdAt)]);

export const loginTokens = pgTable("login_tokens", {
  tokenHash: text("token_hash").primaryKey(),
  email: text("email").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  // connexion (lien magique), inscription (confirme l'email puis crée le compte), reinitialisation (mot de passe oublié)
  purpose: text("purpose").$type<"connexion" | "inscription" | "reinitialisation">().notNull().default("connexion"),
  // Inscription seulement : empreinte du mot de passe choisi, appliquée quand l'email est confirmé.
  pendingPasswordHash: text("pending_password_hash"),
}, (t) => [index("login_tokens_email_idx").on(t.email)]);

// Anciennes sessions (connexion maison, avant Better Auth). Encore lues jusqu'à leur expiration (30 jours au plus).
export const legacySessions = pgTable("sessions", {
  idHash: text("id_hash").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Availability = {
  days: Record<string, number>; // "lun".."dim" -> minutes disponibles (0 = repos)
  longDay?: string;             // jour préféré pour la sortie longue
  notes?: string;               // horaires, indisponibilités ponctuelles
};

export type Equipment = {
  watch: "montre" | "telephone" | "aucun";
  homeTrainer: boolean;
  treadmill: boolean;
  hills: "aucun" | "un_peu" | "beaucoup";
  closedCircuit: boolean;
  clubSessions?: string; // ex: "mercredi soir, fractionné"
};

export const profiles = pgTable("profiles", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  firstName: text("first_name"),
  source: text("source"), // parcours d'arrivée : "paris" | "general"
  sport: text("sport").notNull().default("course"),
  sportDetail: text("sport_detail"),  // précision quand le sport est « autre »
  goalName: text("goal_name"),
  goalDate: date("goal_date"),
  goalTarget: text("goal_target"),
  goalDistanceKm: real("goal_distance_km"),
  goalFormat: text("goal_format"),    // triathlon : "xs" | "s" | "m" | "l" | "xxl", ou distances en clair
  goalElevationM: integer("goal_elevation_m"),
  experience: text("experience"),     // "debutant" | "premier_marathon" (= pratique sans plan) | "confirme"
  weeklyVolume: text("weekly_volume"),// texte libre court ex "20 km"
  availability: jsonb("availability").$type<Availability>(),
  equipment: jsonb("equipment").$type<Equipment>(),
  coachNotes: text("coach_notes"),    // mémoire durable du coach
  onboardedAt: timestamp("onboarded_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const intervalsConnections = pgTable("intervals_connections", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  method: text("method").notNull(), // "oauth" | "apikey"
  athleteId: text("athlete_id").notNull(),
  athleteName: text("athlete_name"),
  secretEnc: text("secret_enc").notNull(), // jeton OAuth ou clé API, chiffré
  scope: text("scope"),
  status: text("status").notNull().default("ok"), // "ok" | "expired"
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const userApiKeys = pgTable("user_api_keys", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  anthropicKeyEnc: text("anthropic_key_enc").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const messages = pgTable("messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  role: text("role").notNull(), // "user" | "assistant"
  content: text("content").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("messages_user_idx").on(t.userId, t.createdAt)]);

export const aiUsage = pgTable("ai_usage", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  model: text("model").notNull(),
  inputTokens: integer("input_tokens").notNull(),
  outputTokens: integer("output_tokens").notNull(),
  cacheReadTokens: integer("cache_read_tokens").notNull().default(0),
  cacheWriteTokens: integer("cache_write_tokens").notNull().default(0),
  costMicroUsd: bigint("cost_micro_usd", { mode: "number" }).notNull(),
  paidBy: text("paid_by").notNull(), // "app" | "user"
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("ai_usage_user_idx").on(t.userId)]);

export const coachContactRequests = pgTable("coach_contact_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  message: text("message").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type ProposedWorkout = {
  date: string;            // YYYY-MM-DD
  sport: string;           // type intervals.icu (Run, Ride...)
  name: string;
  description: string;
  duration_minutes: number;
  external_id?: string;    // séance GritGrove existante à remplacer
  fixed?: boolean;         // séance régulière déclarée par l'athlète (triathlon, natation)
};

export const planProposals = pgTable("plan_proposals", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  status: text("status").notNull().default("draft"), // "draft" | "accepted" | "discarded"
  summary: text("summary").notNull(),
  workouts: jsonb("workouts").$type<ProposedWorkout[]>().notNull(),
  removals: jsonb("removals").$type<{ event_id: number; label: string }[]>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
}, (t) => [index("plan_proposals_user_idx").on(t.userId, t.status)]);

/** Ressenti noté par l'athlète après une séance réalisée (aucun appel IA). */
export const sessionFeedback = pgTable("session_feedback", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  activityId: text("activity_id").notNull(),     // id d'activité intervals.icu
  activityDate: text("activity_date").notNull(), // YYYY-MM-DD
  rpe: integer("rpe"),                           // effort perçu 1 à 10, null si reporté
  feel: integer("feel"),                         // niveau d'énergie : 1 très fort ... 5 très faible
  skipped: boolean("skipped").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("session_feedback_user_activity").on(t.userId, t.activityId)]);

/** Retours des testeurs pendant la bêta. */
export const betaFeedback = pgTable("beta_feedback", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }), // null pour les suggestions des agents
  source: text("source").notNull().default("testeur"), // "testeur" | "agent_testeur" | "veille"
  page: text("page"),
  message: text("message").notNull(),
  screenshot: text("screenshot"), // capture d'écran d'un agent (data URL JPEG), jamais de vraie donnée
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  // Suivi du ticket dans /admin
  status: text("status").notNull().default("nouveau"), // "nouveau" | "en_cours" | "fait" | "ecarte"
  adminNote: text("admin_note"),                        // note interne, jamais montrée au testeur
  reply: text("reply"),                                 // dernière réponse envoyée au testeur
  repliedAt: timestamp("replied_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("beta_feedback_status_idx").on(t.status, t.createdAt)]);

/** Questionnaire court proposé après deux semaines d'usage (une ligne par compte). */
export const surveyResponses = pgTable("survey_responses", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  disappointment: text("disappointment"), // "tres" | "un_peu" | "pas" (si GritGrove disparaissait)
  helps: text("helps"),                   // ce qui aide le plus
  missing: text("missing"),               // ce qui freine ou manque
  snoozedUntil: timestamp("snoozed_until", { withTimezone: true }),
  answeredAt: timestamp("answered_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Tests de zones : programmés par le coach, puis complétés avec les seuils mesurés. */
export const zoneTests = pgTable("zone_tests", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  sport: text("sport").notNull(),                 // "course" | "velo"
  status: text("status").notNull().default("planned"), // "planned" | "done" | "cancelled"
  plannedDate: date("planned_date"),
  protocol: text("protocol"),                     // résumé du protocole annoncé
  testedOn: date("tested_on"),
  source: text("source"),                         // "test" | "course" | "intervals"
  lthr: integer("lthr"),                          // FC seuil
  maxHr: integer("max_hr"),
  thresholdPaceSec: integer("threshold_pace_sec"),// allure seuil en secondes par km
  ftp: integer("ftp"),                            // watts
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("zone_tests_user_idx").on(t.userId, t.sport, t.status)]);

/** Séances validées sans intervals.icu (pas de montre ou montre pas encore reliée) : le plan vit dans GritGrove. */
export const localWorkouts = pgTable("local_workouts", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  externalId: text("external_id").notNull(),
  date: text("date").notNull(),             // YYYY-MM-DD
  sport: text("sport").notNull(),           // type intervals.icu (Run, Walk...)
  name: text("name").notNull(),
  description: text("description").notNull(),
  durationMinutes: integer("duration_minutes").notNull(),
  doneAt: timestamp("done_at", { withTimezone: true }),
  doneMinutes: integer("done_minutes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("local_workouts_user_ext").on(t.userId, t.externalId), index("local_workouts_user_date").on(t.userId, t.date)]);
