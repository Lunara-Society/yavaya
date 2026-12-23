CREATE TABLE "film_keys" (
	"owner_user_id" uuid PRIMARY KEY NOT NULL,
	"key_sealed" text NOT NULL,
	"saved_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "film_keys" ADD CONSTRAINT "film_keys_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;