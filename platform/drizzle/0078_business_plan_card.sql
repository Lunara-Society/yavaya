ALTER TABLE "business_clients" ADD COLUMN "card_session" text;--> statement-breakpoint
ALTER TABLE "business_clients" ADD COLUMN "card_subscription" text;--> statement-breakpoint
ALTER TABLE "business_clients" ADD COLUMN "card_on" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "business_clients" ADD COLUMN "charge_on" date;--> statement-breakpoint
ALTER TABLE "business_clients" ADD COLUMN "card_trouble" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "business_clients" ADD COLUMN "email_sealed" text;--> statement-breakpoint
ALTER TABLE "business_clients" ADD COLUMN "warned_for" date;