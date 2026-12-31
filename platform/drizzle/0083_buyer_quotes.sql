CREATE TABLE "trade_events" (
	"seller_id" uuid NOT NULL,
	"subject" uuid NOT NULL,
	"kind" text NOT NULL,
	"day" text NOT NULL,
	"visitor" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "trade_quotes" (
	"id" uuid PRIMARY KEY NOT NULL,
	"seller_id" uuid NOT NULL,
	"buyer_id" uuid,
	"request_id" uuid,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"currency" char(3) NOT NULL,
	"lines" jsonb NOT NULL,
	"total_minor" bigint NOT NULL,
	"delivery" text NOT NULL,
	"photos" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"state" text DEFAULT 'pending' NOT NULL,
	"feedback" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"accepted_at" timestamp with time zone,
	"scheduled_at" timestamp with time zone,
	"confirmed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "wanted_requests" (
	"id" uuid PRIMARY KEY NOT NULL,
	"buyer_id" uuid NOT NULL,
	"location_id" uuid NOT NULL,
	"title" text NOT NULL,
	"details" text NOT NULL,
	"category" "listing_category" NOT NULL,
	"currency" char(3) NOT NULL,
	"budget_minor" bigint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"closed_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "trade_events" ADD CONSTRAINT "trade_events_seller_id_users_id_fk" FOREIGN KEY ("seller_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trade_quotes" ADD CONSTRAINT "trade_quotes_seller_id_users_id_fk" FOREIGN KEY ("seller_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trade_quotes" ADD CONSTRAINT "trade_quotes_buyer_id_users_id_fk" FOREIGN KEY ("buyer_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trade_quotes" ADD CONSTRAINT "trade_quotes_request_id_wanted_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."wanted_requests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wanted_requests" ADD CONSTRAINT "wanted_requests_buyer_id_users_id_fk" FOREIGN KEY ("buyer_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wanted_requests" ADD CONSTRAINT "wanted_requests_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "trade_event_once" ON "trade_events" USING btree ("seller_id","day","subject","kind","visitor");--> statement-breakpoint
CREATE INDEX "trade_event_window" ON "trade_events" USING btree ("day");--> statement-breakpoint
CREATE UNIQUE INDEX "one_offer_per_seller" ON "trade_quotes" USING btree ("request_id","seller_id");--> statement-breakpoint
CREATE INDEX "quote_seller" ON "trade_quotes" USING btree ("seller_id","updated_at");--> statement-breakpoint
CREATE INDEX "quote_buyer" ON "trade_quotes" USING btree ("buyer_id","updated_at");--> statement-breakpoint
CREATE INDEX "quote_sales" ON "trade_quotes" USING btree ("seller_id","confirmed_at");--> statement-breakpoint
CREATE INDEX "wanted_board" ON "wanted_requests" USING btree ("location_id","category","created_at");--> statement-breakpoint
CREATE INDEX "wanted_owner" ON "wanted_requests" USING btree ("buyer_id","created_at");--> statement-breakpoint
CREATE INDEX "wanted_current" ON "wanted_requests" USING btree ("created_at");