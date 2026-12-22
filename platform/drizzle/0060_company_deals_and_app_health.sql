CREATE TABLE "mercadito_deals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"listing_id" uuid NOT NULL,
	"seller_user_id" uuid NOT NULL,
	"buyer_user_id" uuid,
	"token_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"done_at" timestamp with time zone,
	"seller_says" boolean,
	"buyer_says" boolean
);
--> statement-breakpoint
CREATE TABLE "app_counts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"day" date NOT NULL,
	"name" text NOT NULL,
	"version" text NOT NULL,
	"n" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "app_failures" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"fingerprint" text NOT NULL,
	"version" text NOT NULL,
	"message" text NOT NULL,
	"place" text NOT NULL,
	"n" integer DEFAULT 1 NOT NULL,
	"first_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "barrio_signals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"service" text NOT NULL,
	"state" text NOT NULL,
	"location_id" uuid NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "company_companions" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"kinds" text[] NOT NULL,
	"skills" text[] DEFAULT '{}' NOT NULL,
	"gender" text,
	"pay" text NOT NULL,
	"price_text" text,
	"about" text,
	"location_id" uuid NOT NULL,
	"phone_sealed" text NOT NULL,
	"barred_at" timestamp with time zone,
	"pledged_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "company_offers" (
	"request_id" uuid NOT NULL,
	"companion_user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "company_offers_request_id_companion_user_id_pk" PRIMARY KEY("request_id","companion_user_id")
);
--> statement-breakpoint
CREATE TABLE "company_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"requester_user_id" uuid NOT NULL,
	"for_whom" text NOT NULL,
	"kind" text NOT NULL,
	"needs" text[] DEFAULT '{}' NOT NULL,
	"prefers" text DEFAULT 'any' NOT NULL,
	"location_id" uuid NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"hours" smallint NOT NULL,
	"can_pay" boolean DEFAULT false NOT NULL,
	"details_sealed" text NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"companion_user_id" uuid,
	"follow_hash" text NOT NULL,
	"last_update" text,
	"last_update_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"matched_at" timestamp with time zone,
	"here_at" timestamp with time zone,
	"ended_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "company_thanks" (
	"request_id" uuid NOT NULL,
	"from_user_id" uuid NOT NULL,
	"to_user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "company_thanks_request_id_from_user_id_pk" PRIMARY KEY("request_id","from_user_id")
);
--> statement-breakpoint
CREATE TABLE "user_blocks" (
	"blocker_user_id" uuid NOT NULL,
	"blocked_user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_blocks_blocker_user_id_blocked_user_id_pk" PRIMARY KEY("blocker_user_id","blocked_user_id")
);
--> statement-breakpoint
ALTER TABLE "mercadito_listings" ADD COLUMN "behalf_name" text;--> statement-breakpoint
ALTER TABLE "mercadito_listings" ADD COLUMN "behalf_phone_sealed" text;--> statement-breakpoint
ALTER TABLE "mercadito_listings" ADD COLUMN "behalf_consent_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "mercadito_deals" ADD CONSTRAINT "mercadito_deals_listing_id_mercadito_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."mercadito_listings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mercadito_deals" ADD CONSTRAINT "mercadito_deals_seller_user_id_users_id_fk" FOREIGN KEY ("seller_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mercadito_deals" ADD CONSTRAINT "mercadito_deals_buyer_user_id_users_id_fk" FOREIGN KEY ("buyer_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "barrio_signals" ADD CONSTRAINT "barrio_signals_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "barrio_signals" ADD CONSTRAINT "barrio_signals_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "company_companions" ADD CONSTRAINT "company_companions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "company_companions" ADD CONSTRAINT "company_companions_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "company_offers" ADD CONSTRAINT "company_offers_request_id_company_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."company_requests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "company_offers" ADD CONSTRAINT "company_offers_companion_user_id_users_id_fk" FOREIGN KEY ("companion_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "company_requests" ADD CONSTRAINT "company_requests_requester_user_id_users_id_fk" FOREIGN KEY ("requester_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "company_requests" ADD CONSTRAINT "company_requests_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "company_requests" ADD CONSTRAINT "company_requests_companion_user_id_users_id_fk" FOREIGN KEY ("companion_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "company_thanks" ADD CONSTRAINT "company_thanks_request_id_company_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."company_requests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "company_thanks" ADD CONSTRAINT "company_thanks_from_user_id_users_id_fk" FOREIGN KEY ("from_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "company_thanks" ADD CONSTRAINT "company_thanks_to_user_id_users_id_fk" FOREIGN KEY ("to_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_blocks" ADD CONSTRAINT "user_blocks_blocker_user_id_users_id_fk" FOREIGN KEY ("blocker_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_blocks" ADD CONSTRAINT "user_blocks_blocked_user_id_users_id_fk" FOREIGN KEY ("blocked_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "mercadito_deals_token_key" ON "mercadito_deals" USING btree ("token_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "mercadito_deals_once_key" ON "mercadito_deals" USING btree ("listing_id","buyer_user_id");--> statement-breakpoint
CREATE INDEX "mercadito_deals_seller_idx" ON "mercadito_deals" USING btree ("seller_user_id","done_at");--> statement-breakpoint
CREATE INDEX "mercadito_deals_buyer_idx" ON "mercadito_deals" USING btree ("buyer_user_id","done_at");--> statement-breakpoint
CREATE UNIQUE INDEX "app_counts_key" ON "app_counts" USING btree ("day","name","version");--> statement-breakpoint
CREATE UNIQUE INDEX "app_failures_key" ON "app_failures" USING btree ("fingerprint");--> statement-breakpoint
CREATE INDEX "app_failures_last_idx" ON "app_failures" USING btree ("last_at");--> statement-breakpoint
CREATE INDEX "barrio_signals_place_idx" ON "barrio_signals" USING btree ("location_id","service","at");--> statement-breakpoint
CREATE INDEX "barrio_signals_recent_idx" ON "barrio_signals" USING btree ("at");--> statement-breakpoint
CREATE INDEX "barrio_signals_user_idx" ON "barrio_signals" USING btree ("user_id","service","at");--> statement-breakpoint
CREATE INDEX "company_companions_place_idx" ON "company_companions" USING btree ("location_id","active");--> statement-breakpoint
CREATE INDEX "company_offers_companion_idx" ON "company_offers" USING btree ("companion_user_id","created_at");--> statement-breakpoint
CREATE INDEX "company_requests_open_idx" ON "company_requests" USING btree ("status","starts_at");--> statement-breakpoint
CREATE INDEX "company_requests_requester_idx" ON "company_requests" USING btree ("requester_user_id","created_at");--> statement-breakpoint
CREATE INDEX "company_requests_companion_idx" ON "company_requests" USING btree ("companion_user_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "company_requests_follow_key" ON "company_requests" USING btree ("follow_hash");--> statement-breakpoint
CREATE INDEX "company_thanks_to_idx" ON "company_thanks" USING btree ("to_user_id");--> statement-breakpoint
CREATE INDEX "user_blocks_blocked_idx" ON "user_blocks" USING btree ("blocked_user_id");