CREATE TABLE "food_price_sources" (
	"source" text PRIMARY KEY NOT NULL,
	"checked_at" timestamp with time zone NOT NULL,
	"ok" boolean NOT NULL,
	"note" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "food_prices" (
	"country" text NOT NULL,
	"food" text NOT NULL,
	"kind" text NOT NULL,
	"place" text NOT NULL,
	"month" text NOT NULL,
	"unit" text NOT NULL,
	"amount" integer NOT NULL,
	"currency" text NOT NULL,
	"source" text NOT NULL,
	"origin" text NOT NULL,
	"read_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "food_prices_country_food_kind_place_month_pk" PRIMARY KEY("country","food","kind","place","month")
);
--> statement-breakpoint
CREATE INDEX "food_prices_country_month_idx" ON "food_prices" USING btree ("country","month");