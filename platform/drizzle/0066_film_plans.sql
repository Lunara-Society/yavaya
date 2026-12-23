ALTER TYPE "public"."payment_domain" ADD VALUE 'film_plan';--> statement-breakpoint
ALTER TYPE "public"."payment_domain" ADD VALUE 'film_credits';--> statement-breakpoint
CREATE TABLE "film_credit_accounts" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"plan_credits" integer DEFAULT 0 NOT NULL,
	"bought_credits" integer DEFAULT 0 NOT NULL,
	"bought_until" timestamp with time zone,
	"period_key" text DEFAULT '' NOT NULL,
	"agreed_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "film_credits_not_below_zero" CHECK ("film_credit_accounts"."plan_credits" >= 0 and "film_credit_accounts"."bought_credits" >= 0)
);
--> statement-breakpoint
CREATE TABLE "film_credit_ledger" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"plan_delta" integer NOT NULL,
	"bought_delta" integer NOT NULL,
	"reason" text NOT NULL,
	"reference" text NOT NULL,
	"plan_after" integer NOT NULL,
	"bought_after" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "film_plans" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"plan" text NOT NULL,
	"status" text NOT NULL,
	"provider_subscription_id" text NOT NULL,
	"period_start" timestamp with time zone NOT NULL,
	"period_end" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "film_jobs" ADD COLUMN "credits" integer;--> statement-breakpoint
ALTER TABLE "film_jobs" ADD COLUMN "listing_id" uuid;--> statement-breakpoint
ALTER TABLE "film_credit_accounts" ADD CONSTRAINT "film_credit_accounts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "film_credit_ledger" ADD CONSTRAINT "film_credit_ledger_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "film_plans" ADD CONSTRAINT "film_plans_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "film_credit_ledger_once" ON "film_credit_ledger" USING btree ("user_id","reason","reference");