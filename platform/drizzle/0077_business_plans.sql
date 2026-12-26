CREATE TABLE "business_clients" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_user_id" uuid,
	"brought_by_user_id" uuid,
	"name" text NOT NULL,
	"what" text NOT NULL,
	"town" text NOT NULL,
	"person_sealed" text,
	"phone_sealed" text,
	"phone_mark" text,
	"note_sealed" text,
	"code_sealed" text NOT NULL,
	"code_hash" text NOT NULL,
	"state" text DEFAULT 'asked' NOT NULL,
	"plan" text DEFAULT 'founder' NOT NULL,
	"price_minor" bigint,
	"currency_code" text NOT NULL,
	"accepted_at" timestamp with time zone,
	"may_show" boolean DEFAULT false NOT NULL,
	"link" text,
	"published_on" date,
	"free_until" date,
	"ask_on" date,
	"asked_on" date,
	"answer" text,
	"answered_at" timestamp with time zone,
	"paid_from" date,
	"paid_until" date,
	"price_until" date,
	"ended_on" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "business_payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"number" integer GENERATED ALWAYS AS IDENTITY (sequence name "business_payments_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"client_id" uuid NOT NULL,
	"amount_minor" bigint NOT NULL,
	"currency_code" text NOT NULL,
	"method" text NOT NULL,
	"received_on" date NOT NULL,
	"covers_from" date NOT NULL,
	"covers_until" date NOT NULL,
	"received_by_user_id" uuid,
	"voided_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "business_work" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"client_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"done_on" date NOT NULL,
	"by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "business_clients" ADD CONSTRAINT "business_clients_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "business_clients" ADD CONSTRAINT "business_clients_brought_by_user_id_users_id_fk" FOREIGN KEY ("brought_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "business_payments" ADD CONSTRAINT "business_payments_client_id_business_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."business_clients"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "business_payments" ADD CONSTRAINT "business_payments_received_by_user_id_users_id_fk" FOREIGN KEY ("received_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "business_work" ADD CONSTRAINT "business_work_client_id_business_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."business_clients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "business_work" ADD CONSTRAINT "business_work_by_user_id_users_id_fk" FOREIGN KEY ("by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "business_clients_code_key" ON "business_clients" USING btree ("code_hash");--> statement-breakpoint
CREATE INDEX "business_clients_state_idx" ON "business_clients" USING btree ("state","ask_on");--> statement-breakpoint
CREATE INDEX "business_clients_phone_idx" ON "business_clients" USING btree ("phone_mark");--> statement-breakpoint
CREATE INDEX "business_payments_client_idx" ON "business_payments" USING btree ("client_id","covers_from");--> statement-breakpoint
CREATE UNIQUE INDEX "business_payments_number_key" ON "business_payments" USING btree ("number");--> statement-breakpoint
CREATE INDEX "business_work_client_idx" ON "business_work" USING btree ("client_id","done_on");