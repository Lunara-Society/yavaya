CREATE TABLE "today_ears" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"location_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "today_notices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"author_user_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"detail" text,
	"amount_minor" bigint NOT NULL,
	"currency_code" text NOT NULL,
	"location_id" uuid NOT NULL,
	"corner" text,
	"until_at" timestamp with time zone NOT NULL,
	"state" text DEFAULT 'open' NOT NULL,
	"told" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "today_ears" ADD CONSTRAINT "today_ears_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "today_ears" ADD CONSTRAINT "today_ears_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "today_notices" ADD CONSTRAINT "today_notices_author_user_id_users_id_fk" FOREIGN KEY ("author_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "today_notices" ADD CONSTRAINT "today_notices_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "today_ears_one_key" ON "today_ears" USING btree ("user_id","kind","location_id");--> statement-breakpoint
CREATE INDEX "today_ears_place_idx" ON "today_ears" USING btree ("kind","location_id");--> statement-breakpoint
CREATE INDEX "today_notices_open_idx" ON "today_notices" USING btree ("state","until_at");--> statement-breakpoint
CREATE INDEX "today_notices_author_idx" ON "today_notices" USING btree ("author_user_id","created_at");