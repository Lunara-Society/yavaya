CREATE TABLE "film_assets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_user_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"roxi" boolean DEFAULT false NOT NULL,
	"storage_key" text NOT NULL,
	"content_type" text NOT NULL,
	"byte_size" integer NOT NULL,
	"duration_ms" integer,
	"width" integer,
	"height" integer,
	"removed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "film_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_user_id" uuid NOT NULL,
	"engine" text NOT NULL,
	"mode" text NOT NULL,
	"prompt" text NOT NULL,
	"seconds" smallint NOT NULL,
	"aspect" text NOT NULL,
	"inputs" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"payload" jsonb NOT NULL,
	"batch_id" uuid NOT NULL,
	"batch_index" smallint DEFAULT 0 NOT NULL,
	"state" text DEFAULT 'quoted' NOT NULL,
	"price_usd" numeric(10, 4) NOT NULL,
	"request_id" text,
	"correlation_id" text,
	"failure" text,
	"result_url" text,
	"storage_key" text,
	"byte_size" integer,
	"attempts" smallint DEFAULT 0 NOT NULL,
	"checked_at" timestamp with time zone,
	"submitted_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "film_assets" ADD CONSTRAINT "film_assets_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "film_jobs" ADD CONSTRAINT "film_jobs_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "film_assets_owner_idx" ON "film_assets" USING btree ("owner_user_id","created_at");--> statement-breakpoint
CREATE INDEX "film_jobs_owner_idx" ON "film_jobs" USING btree ("owner_user_id","created_at");--> statement-breakpoint
CREATE INDEX "film_jobs_state_idx" ON "film_jobs" USING btree ("state","checked_at");--> statement-breakpoint
CREATE INDEX "film_jobs_batch_idx" ON "film_jobs" USING btree ("batch_id");