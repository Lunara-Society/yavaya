CREATE TABLE "sunrise_invites" (
	"code_hash" text PRIMARY KEY NOT NULL,
	"from_user_id" uuid NOT NULL,
	"whose" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sunrise_watchers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_user_id" uuid NOT NULL,
	"watcher_user_id" uuid NOT NULL,
	"by_email" boolean DEFAULT false NOT NULL,
	"hug_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sunrises" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"by_minute" smallint NOT NULL,
	"time_zone" text NOT NULL,
	"last_at" timestamp with time zone NOT NULL,
	"call_at" timestamp with time zone,
	"spoke_at" timestamp with time zone,
	"spoke_user_id" uuid,
	"rest_until" date,
	"missed" smallint DEFAULT 0 NOT NULL,
	"due_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sunrise_invites" ADD CONSTRAINT "sunrise_invites_from_user_id_users_id_fk" FOREIGN KEY ("from_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sunrise_watchers" ADD CONSTRAINT "sunrise_watchers_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sunrise_watchers" ADD CONSTRAINT "sunrise_watchers_watcher_user_id_users_id_fk" FOREIGN KEY ("watcher_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sunrises" ADD CONSTRAINT "sunrises_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sunrises" ADD CONSTRAINT "sunrises_spoke_user_id_users_id_fk" FOREIGN KEY ("spoke_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sunrise_invites_from_idx" ON "sunrise_invites" USING btree ("from_user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "sunrise_watchers_pair_key" ON "sunrise_watchers" USING btree ("owner_user_id","watcher_user_id");--> statement-breakpoint
CREATE INDEX "sunrise_watchers_watcher_idx" ON "sunrise_watchers" USING btree ("watcher_user_id");--> statement-breakpoint
CREATE INDEX "sunrises_due_idx" ON "sunrises" USING btree ("due_at");