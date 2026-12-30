CREATE TABLE "work_interviews" (
	"application_id" uuid PRIMARY KEY NOT NULL,
	"revision" uuid DEFAULT gen_random_uuid() NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"zone" text NOT NULL,
	"mode" text NOT NULL,
	"status" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "work_saved_posts" (
	"user_id" uuid NOT NULL,
	"post_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "work_searches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"href" text NOT NULL,
	"alerts" boolean DEFAULT false NOT NULL,
	"checked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "work_interviews" ADD CONSTRAINT "work_interviews_application_id_work_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."work_applications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_saved_posts" ADD CONSTRAINT "work_saved_posts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_saved_posts" ADD CONSTRAINT "work_saved_posts_post_id_work_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."work_posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_searches" ADD CONSTRAINT "work_searches_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "work_interview_schedule_idx" ON "work_interviews" USING btree ("status","starts_at");--> statement-breakpoint
CREATE UNIQUE INDEX "work_saved_post_member_idx" ON "work_saved_posts" USING btree ("user_id","post_id");--> statement-breakpoint
CREATE UNIQUE INDEX "work_search_member_idx" ON "work_searches" USING btree ("user_id","href");--> statement-breakpoint
CREATE INDEX "work_search_alert_idx" ON "work_searches" USING btree ("alerts","checked_at");