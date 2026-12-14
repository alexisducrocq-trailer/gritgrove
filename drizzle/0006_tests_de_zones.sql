CREATE TABLE "zone_tests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"sport" text NOT NULL,
	"status" text DEFAULT 'planned' NOT NULL,
	"planned_date" date,
	"protocol" text,
	"tested_on" date,
	"source" text,
	"lthr" integer,
	"max_hr" integer,
	"threshold_pace_sec" integer,
	"ftp" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "zone_tests" ADD CONSTRAINT "zone_tests_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "zone_tests_user_idx" ON "zone_tests" USING btree ("user_id","sport","status");