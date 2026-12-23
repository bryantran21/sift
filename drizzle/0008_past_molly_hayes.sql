CREATE TABLE "account_access" (
	"user_id" text PRIMARY KEY NOT NULL,
	"email" text,
	"name" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"is_admin" boolean DEFAULT false NOT NULL,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "account_access" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "user_profile" ADD COLUMN "pref_industries" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "user_profile" ADD COLUMN "pref_roles" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "user_profile" ADD COLUMN "pref_levels" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
CREATE INDEX "account_access_status_idx" ON "account_access" USING btree ("status");