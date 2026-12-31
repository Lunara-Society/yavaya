CREATE TABLE "shared_buy_people" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"buy_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"parts" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shared_buys" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_user_id" uuid NOT NULL,
	"title" text NOT NULL,
	"detail" text,
	"corner" text,
	"total_minor" bigint NOT NULL,
	"currency_code" text NOT NULL,
	"parts" integer NOT NULL,
	"mine" integer NOT NULL,
	"location_id" uuid NOT NULL,
	"until_at" timestamp with time zone NOT NULL,
	"state" text DEFAULT 'open' NOT NULL,
	"told" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "shared_buy_people" ADD CONSTRAINT "shared_buy_people_buy_id_shared_buys_id_fk" FOREIGN KEY ("buy_id") REFERENCES "public"."shared_buys"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shared_buy_people" ADD CONSTRAINT "shared_buy_people_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shared_buys" ADD CONSTRAINT "shared_buys_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shared_buys" ADD CONSTRAINT "shared_buys_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "shared_buy_people_one_key" ON "shared_buy_people" USING btree ("buy_id","user_id");--> statement-breakpoint
CREATE INDEX "shared_buy_people_user_idx" ON "shared_buy_people" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "shared_buys_open_idx" ON "shared_buys" USING btree ("state","until_at");--> statement-breakpoint
CREATE INDEX "shared_buys_owner_idx" ON "shared_buys" USING btree ("owner_user_id","created_at");