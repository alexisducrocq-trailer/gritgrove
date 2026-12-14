CREATE TABLE "survey_responses" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"disappointment" text,
	"helps" text,
	"missing" text,
	"snoozed_until" timestamp with time zone,
	"answered_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "beta_feedback" ADD COLUMN "status" text DEFAULT 'nouveau' NOT NULL;--> statement-breakpoint
ALTER TABLE "beta_feedback" ADD COLUMN "admin_note" text;--> statement-breakpoint
ALTER TABLE "beta_feedback" ADD COLUMN "reply" text;--> statement-breakpoint
ALTER TABLE "beta_feedback" ADD COLUMN "replied_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "beta_feedback" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "survey_responses" ADD CONSTRAINT "survey_responses_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "beta_feedback_status_idx" ON "beta_feedback" USING btree ("status","created_at");