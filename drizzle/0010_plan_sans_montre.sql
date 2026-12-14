CREATE TABLE "local_workouts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"external_id" text NOT NULL,
	"date" text NOT NULL,
	"sport" text NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"duration_minutes" integer NOT NULL,
	"done_at" timestamp with time zone,
	"done_minutes" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "local_workouts" ADD CONSTRAINT "local_workouts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "local_workouts_user_ext" ON "local_workouts" USING btree ("user_id","external_id");--> statement-breakpoint
CREATE INDEX "local_workouts_user_date" ON "local_workouts" USING btree ("user_id","date");