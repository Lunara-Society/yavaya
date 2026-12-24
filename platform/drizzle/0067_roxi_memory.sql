CREATE TABLE "roxi_memory_settings" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"general" boolean DEFAULT false NOT NULL,
	"general_at" timestamp with time zone,
	"sensitive" boolean DEFAULT false NOT NULL,
	"sensitive_at" timestamp with time zone,
	"wording" text NOT NULL,
	"pin_hash" text,
	"open_session_id" uuid,
	"open_until" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "roxi_conversations" ADD COLUMN "erase_requested_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "roxi_conversations" ADD COLUMN "erased_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "roxi_items" ADD COLUMN "private" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "roxi_memory_settings" ADD CONSTRAINT "roxi_memory_settings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;