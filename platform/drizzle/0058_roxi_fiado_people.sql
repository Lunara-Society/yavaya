CREATE TABLE "roxi_fiado_people" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name_sealed" text NOT NULL,
	"phone_sealed" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "roxi_business_entries" ADD COLUMN "person_id" uuid;--> statement-breakpoint
ALTER TABLE "roxi_fiado_people" ADD CONSTRAINT "roxi_fiado_people_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "roxi_fiado_people_user_idx" ON "roxi_fiado_people" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "roxi_business_entries" ADD CONSTRAINT "roxi_business_entries_person_id_roxi_fiado_people_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."roxi_fiado_people"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "roxi_business_entries_person_idx" ON "roxi_business_entries" USING btree ("person_id");