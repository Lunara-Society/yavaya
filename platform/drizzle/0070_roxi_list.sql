CREATE TABLE "roxi_lists" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"body_sealed" text NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "roxi_lists" ADD CONSTRAINT "roxi_lists_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;