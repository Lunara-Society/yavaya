ALTER TYPE "public"."payment_domain" ADD VALUE 'studio_pass';--> statement-breakpoint
CREATE TABLE "studio_passes" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"status" text NOT NULL,
	"provider_subscription_id" text NOT NULL,
	"period_start" timestamp with time zone NOT NULL,
	"period_end" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "studio_passes" ADD CONSTRAINT "studio_passes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "studio_passes_due_idx" ON "studio_passes" USING btree ("status","period_end");