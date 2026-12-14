ALTER TABLE "beta_feedback" ALTER COLUMN "user_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "beta_feedback" ADD COLUMN "source" text DEFAULT 'testeur' NOT NULL;--> statement-breakpoint
ALTER TABLE "beta_feedback" ADD COLUMN "screenshot" text;