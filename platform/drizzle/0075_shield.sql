CREATE TABLE "shield_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"marks" text[] NOT NULL,
	"site" text,
	"kind" text,
	"last_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shield_people" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"message_id" uuid NOT NULL,
	"who" text NOT NULL,
	"told" text,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "shield_people" ADD CONSTRAINT "shield_people_message_id_shield_messages_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."shield_messages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "shield_messages_marks_idx" ON "shield_messages" USING gin ("marks");--> statement-breakpoint
CREATE INDEX "shield_messages_site_idx" ON "shield_messages" USING btree ("site");--> statement-breakpoint
CREATE INDEX "shield_messages_last_idx" ON "shield_messages" USING btree ("last_at");--> statement-breakpoint
CREATE UNIQUE INDEX "shield_people_once_key" ON "shield_people" USING btree ("message_id","who");--> statement-breakpoint
CREATE INDEX "shield_people_at_idx" ON "shield_people" USING btree ("at");