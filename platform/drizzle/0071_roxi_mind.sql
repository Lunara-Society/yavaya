CREATE TABLE "roxi_mind" (
	"owner_user_id" uuid PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"key_sealed" text NOT NULL,
	"open" boolean DEFAULT true NOT NULL,
	"saved_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "roxi_mind_days" (
	"day" text PRIMARY KEY NOT NULL,
	"neurons" integer DEFAULT 0 NOT NULL,
	"answers" integer DEFAULT 0 NOT NULL,
	"failures" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "roxi_mind" ADD CONSTRAINT "roxi_mind_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;