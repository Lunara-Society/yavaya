CREATE TABLE "turn_agendas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_user_id" uuid NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"trade" text NOT NULL,
	"location_id" uuid NOT NULL,
	"corner" text,
	"note" text,
	"currency_code" text NOT NULL,
	"week" jsonb NOT NULL,
	"late_minutes" integer DEFAULT 0 NOT NULL,
	"late_on" text,
	"members_only" boolean DEFAULT false NOT NULL,
	"state" text DEFAULT 'open' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "turn_bookings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agenda_id" uuid NOT NULL,
	"kind" text DEFAULT 'turn' NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"service" text,
	"price_minor" bigint,
	"who_sealed" text,
	"phone_sealed" text,
	"ask_sealed" text,
	"phone_mark" text,
	"customer_user_id" uuid,
	"by" text DEFAULT 'customer' NOT NULL,
	"code_hash" text,
	"code_sealed" text,
	"state" text DEFAULT 'booked' NOT NULL,
	"told_day_at" timestamp with time zone,
	"told_soon_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "turn_refusals" (
	"agenda_id" uuid NOT NULL,
	"phone_mark" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "turn_refusals_agenda_id_phone_mark_pk" PRIMARY KEY("agenda_id","phone_mark")
);
--> statement-breakpoint
CREATE TABLE "turn_services" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agenda_id" uuid NOT NULL,
	"name" text NOT NULL,
	"minutes" integer NOT NULL,
	"price_minor" bigint,
	"position" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "turn_agendas" ADD CONSTRAINT "turn_agendas_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "turn_agendas" ADD CONSTRAINT "turn_agendas_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "turn_bookings" ADD CONSTRAINT "turn_bookings_agenda_id_turn_agendas_id_fk" FOREIGN KEY ("agenda_id") REFERENCES "public"."turn_agendas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "turn_bookings" ADD CONSTRAINT "turn_bookings_customer_user_id_users_id_fk" FOREIGN KEY ("customer_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "turn_refusals" ADD CONSTRAINT "turn_refusals_agenda_id_turn_agendas_id_fk" FOREIGN KEY ("agenda_id") REFERENCES "public"."turn_agendas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "turn_services" ADD CONSTRAINT "turn_services_agenda_id_turn_agendas_id_fk" FOREIGN KEY ("agenda_id") REFERENCES "public"."turn_agendas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "turn_agendas_owner_key" ON "turn_agendas" USING btree ("owner_user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "turn_agendas_slug_key" ON "turn_agendas" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "turn_agendas_place_idx" ON "turn_agendas" USING btree ("state","location_id");--> statement-breakpoint
CREATE INDEX "turn_bookings_day_idx" ON "turn_bookings" USING btree ("agenda_id","starts_at");--> statement-breakpoint
CREATE UNIQUE INDEX "turn_bookings_code_key" ON "turn_bookings" USING btree ("code_hash");--> statement-breakpoint
CREATE INDEX "turn_bookings_phone_idx" ON "turn_bookings" USING btree ("phone_mark","starts_at");--> statement-breakpoint
CREATE INDEX "turn_bookings_customer_idx" ON "turn_bookings" USING btree ("customer_user_id","starts_at");--> statement-breakpoint
CREATE INDEX "turn_services_agenda_idx" ON "turn_services" USING btree ("agenda_id","position");