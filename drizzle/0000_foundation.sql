CREATE TYPE "public"."application_status" AS ENUM('submitted', 'shortlisted', 'rejected', 'withdrawn');--> statement-breakpoint
CREATE TYPE "public"."assignment_status" AS ENUM('proposed', 'approved', 'rejected', 'awaiting_fulfillment', 'fulfilled', 'uploaded', 'overdue', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."campaign_status" AS ENUM('pending_payment', 'recruiting', 'in_progress', 'completed', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."campaign_type" AS ENUM('product_shipping', 'store_visit');--> statement-breakpoint
CREATE TYPE "public"."industry_type" AS ENUM('cosmetics', 'beauty_salon', 'dermatology', 'restaurant', 'other');--> statement-breakpoint
CREATE TYPE "public"."locale_code" AS ENUM('ko', 'ja');--> statement-breakpoint
CREATE TYPE "public"."pr_review_status" AS ENUM('pending', 'passed', 'revision_requested');--> statement-breakpoint
CREATE TYPE "public"."reliability_grade" AS ENUM('high', 'normal', 'caution');--> statement-breakpoint
CREATE TYPE "public"."sns_channel" AS ENUM('instagram', 'tiktok');--> statement-breakpoint
CREATE TYPE "public"."tenant_status" AS ENUM('active', 'suspended');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('brand', 'influencer', 'admin');--> statement-breakpoint
CREATE TABLE "ai_recommendations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"seeding_assignment_id" uuid NOT NULL,
	"fit_score" numeric(5, 2) NOT NULL,
	"reason_ko" text NOT NULL,
	"is_fallback_rule_based" boolean DEFAULT false NOT NULL,
	"model_name" text NOT NULL,
	"input_snapshot_hash" text NOT NULL,
	"generated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ai_recommendations_seeding_assignment_id_unique" UNIQUE("seeding_assignment_id")
);
--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_user_id" uuid,
	"actor_role" text NOT NULL,
	"tenant_id" uuid,
	"action" text NOT NULL,
	"target_table" text NOT NULL,
	"target_id" uuid NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "brand_notes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"seeding_assignment_id" uuid NOT NULL,
	"tenant_id" uuid NOT NULL,
	"author_user_id" uuid NOT NULL,
	"tracking_number" text,
	"note_text" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "brand_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"brand_name" text NOT NULL,
	"industry" "industry_type" NOT NULL,
	"contact_name" text NOT NULL,
	"contact_phone" text NOT NULL,
	"product_summary" text NOT NULL,
	"website_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "brand_profiles_tenant_id_unique" UNIQUE("tenant_id")
);
--> statement-breakpoint
CREATE TABLE "campaign_applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"campaign_id" uuid NOT NULL,
	"influencer_profile_id" uuid NOT NULL,
	"status" "application_status" DEFAULT 'submitted' NOT NULL,
	"pitch_message" text,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "campaigns" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"title" text NOT NULL,
	"campaign_type" "campaign_type" NOT NULL,
	"target_influencer_count" integer NOT NULL,
	"target_channel" "sns_channel" NOT NULL,
	"brand_tone_description" text NOT NULL,
	"required_hashtags" text[] DEFAULT '{}' NOT NULL,
	"guideline_text" text NOT NULL,
	"pr_disclosure_agreed" boolean NOT NULL,
	"pr_disclosure_agreed_at" timestamp with time zone NOT NULL,
	"pr_disclosure_version" text NOT NULL,
	"desired_start_date" date NOT NULL,
	"desired_end_date" date NOT NULL,
	"status" "campaign_status" DEFAULT 'pending_payment' NOT NULL,
	"payment_confirmed_at" timestamp with time zone,
	"payment_confirmed_by_user_id" uuid,
	"has_unread_brand_update" boolean DEFAULT false NOT NULL,
	"created_by_user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "campaigns_id_tenant_id_unique" UNIQUE("id","tenant_id"),
	CONSTRAINT "campaigns_constraint_3" CHECK (target_influencer_count > 0),
	CONSTRAINT "campaigns_constraint_4" CHECK (pr_disclosure_agreed),
	CONSTRAINT "campaigns_constraint_5" CHECK (desired_end_date >= desired_start_date)
);
--> statement-breakpoint
CREATE TABLE "content_submissions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"seeding_assignment_id" uuid NOT NULL,
	"tenant_id" uuid NOT NULL,
	"post_url" text NOT NULL,
	"pr_review_status" "pr_review_status" DEFAULT 'pending' NOT NULL,
	"pr_review_note" text,
	"reviewed_by_user_id" uuid,
	"reviewed_at" timestamp with time zone,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "content_submissions_id_tenant_id_unique" UNIQUE("id","tenant_id")
);
--> statement-breakpoint
CREATE TABLE "daily_metric_snapshots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"content_submission_id" uuid NOT NULL,
	"tenant_id" uuid NOT NULL,
	"snapshot_date" date NOT NULL,
	"views_count" integer DEFAULT 0 NOT NULL,
	"reach_count" integer DEFAULT 0 NOT NULL,
	"saves_count" integer DEFAULT 0 NOT NULL,
	"comments_count" integer DEFAULT 0 NOT NULL,
	"likes_count" integer DEFAULT 0 NOT NULL,
	"recorded_by_user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "daily_metric_snapshots_content_submission_id_snapshot_date_unique" UNIQUE("content_submission_id","snapshot_date")
);
--> statement-breakpoint
CREATE TABLE "influencer_pii_vault" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"influencer_profile_id" uuid NOT NULL,
	"legal_name_enc" text NOT NULL,
	"phone_enc" text NOT NULL,
	"postal_code_enc" text NOT NULL,
	"address_enc" text NOT NULL,
	"key_version" text DEFAULT 'v1' NOT NULL,
	"cross_border_consent_version" text NOT NULL,
	"cross_border_consented_at" timestamp with time zone NOT NULL,
	"retention_expires_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "influencer_pii_vault_influencer_profile_id_unique" UNIQUE("influencer_profile_id")
);
--> statement-breakpoint
CREATE TABLE "influencer_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_account_id" uuid NOT NULL,
	"handle" text NOT NULL,
	"primary_channel" "sns_channel" NOT NULL,
	"channel_url" text NOT NULL,
	"follower_count" integer DEFAULT 0 NOT NULL,
	"categories" text[] DEFAULT '{}' NOT NULL,
	"tone_tags" text[] DEFAULT '{}' NOT NULL,
	"completed_campaigns_count" integer DEFAULT 0 NOT NULL,
	"assigned_campaigns_count" integer DEFAULT 0 NOT NULL,
	"no_show_count" integer DEFAULT 0 NOT NULL,
	"fulfillment_rate" numeric(5, 2) DEFAULT '0' NOT NULL,
	"reliability_grade" "reliability_grade" DEFAULT 'normal' NOT NULL,
	"avg_reach" integer DEFAULT 0 NOT NULL,
	"avg_saves" integer DEFAULT 0 NOT NULL,
	"avg_comments" integer DEFAULT 0 NOT NULL,
	"is_blacklisted" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "influencer_profiles_user_account_id_unique" UNIQUE("user_account_id")
);
--> statement-breakpoint
CREATE TABLE "invitation_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_account_id" uuid NOT NULL,
	"tenant_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	"issued_by_user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "invitation_tokens_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "seeding_assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"campaign_id" uuid NOT NULL,
	"tenant_id" uuid NOT NULL,
	"influencer_profile_id" uuid NOT NULL,
	"status" "assignment_status" DEFAULT 'proposed' NOT NULL,
	"display_order" integer DEFAULT 0 NOT NULL,
	"brand_decision_reason" text,
	"brand_decided_at" timestamp with time zone,
	"fulfillment_tracking_code" text,
	"visit_scheduled_at" timestamp with time zone,
	"received_confirmed_at" timestamp with time zone,
	"upload_due_date" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "seeding_assignments_id_tenant_id_unique" UNIQUE("id","tenant_id")
);
--> statement-breakpoint
CREATE TABLE "tenants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"status" "tenant_status" DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid,
	"email" text NOT NULL,
	"role" "user_role" NOT NULL,
	"preferred_locale" "locale_code" NOT NULL,
	"has_shipping_access" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"last_login_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_accounts_email_unique" UNIQUE("email"),
	CONSTRAINT "user_accounts_id_tenant_id_unique" UNIQUE("id","tenant_id"),
	CONSTRAINT "user_accounts_constraint_3" CHECK (role <> 'brand' or tenant_id is not null),
	CONSTRAINT "user_accounts_constraint_4" CHECK (not has_shipping_access or role = 'admin')
);
--> statement-breakpoint
ALTER TABLE "ai_recommendations" ADD CONSTRAINT "ai_recommendations_seeding_assignment_id_seeding_assignments_id_fk" FOREIGN KEY ("seeding_assignment_id") REFERENCES "public"."seeding_assignments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_user_id_user_accounts_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."user_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "brand_notes" ADD CONSTRAINT "brand_notes_seeding_assignment_id_seeding_assignments_id_fk" FOREIGN KEY ("seeding_assignment_id") REFERENCES "public"."seeding_assignments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "brand_notes" ADD CONSTRAINT "brand_notes_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "brand_notes" ADD CONSTRAINT "brand_notes_author_user_id_user_accounts_id_fk" FOREIGN KEY ("author_user_id") REFERENCES "public"."user_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "brand_notes" ADD CONSTRAINT "brand_notes_seeding_assignment_id_tenant_id_seeding_assignments_id_tenant_id_fk" FOREIGN KEY ("seeding_assignment_id","tenant_id") REFERENCES "public"."seeding_assignments"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "brand_profiles" ADD CONSTRAINT "brand_profiles_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign_applications" ADD CONSTRAINT "campaign_applications_campaign_id_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaigns"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign_applications" ADD CONSTRAINT "campaign_applications_influencer_profile_id_influencer_profiles_id_fk" FOREIGN KEY ("influencer_profile_id") REFERENCES "public"."influencer_profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_payment_confirmed_by_user_id_user_accounts_id_fk" FOREIGN KEY ("payment_confirmed_by_user_id") REFERENCES "public"."user_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_created_by_user_id_user_accounts_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."user_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_submissions" ADD CONSTRAINT "content_submissions_seeding_assignment_id_seeding_assignments_id_fk" FOREIGN KEY ("seeding_assignment_id") REFERENCES "public"."seeding_assignments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_submissions" ADD CONSTRAINT "content_submissions_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_submissions" ADD CONSTRAINT "content_submissions_reviewed_by_user_id_user_accounts_id_fk" FOREIGN KEY ("reviewed_by_user_id") REFERENCES "public"."user_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_submissions" ADD CONSTRAINT "content_submissions_seeding_assignment_id_tenant_id_seeding_assignments_id_tenant_id_fk" FOREIGN KEY ("seeding_assignment_id","tenant_id") REFERENCES "public"."seeding_assignments"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_metric_snapshots" ADD CONSTRAINT "daily_metric_snapshots_content_submission_id_content_submissions_id_fk" FOREIGN KEY ("content_submission_id") REFERENCES "public"."content_submissions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_metric_snapshots" ADD CONSTRAINT "daily_metric_snapshots_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_metric_snapshots" ADD CONSTRAINT "daily_metric_snapshots_recorded_by_user_id_user_accounts_id_fk" FOREIGN KEY ("recorded_by_user_id") REFERENCES "public"."user_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_metric_snapshots" ADD CONSTRAINT "daily_metric_snapshots_content_submission_id_tenant_id_content_submissions_id_tenant_id_fk" FOREIGN KEY ("content_submission_id","tenant_id") REFERENCES "public"."content_submissions"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "influencer_pii_vault" ADD CONSTRAINT "influencer_pii_vault_influencer_profile_id_influencer_profiles_id_fk" FOREIGN KEY ("influencer_profile_id") REFERENCES "public"."influencer_profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "influencer_profiles" ADD CONSTRAINT "influencer_profiles_user_account_id_user_accounts_id_fk" FOREIGN KEY ("user_account_id") REFERENCES "public"."user_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invitation_tokens" ADD CONSTRAINT "invitation_tokens_user_account_id_user_accounts_id_fk" FOREIGN KEY ("user_account_id") REFERENCES "public"."user_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invitation_tokens" ADD CONSTRAINT "invitation_tokens_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invitation_tokens" ADD CONSTRAINT "invitation_tokens_issued_by_user_id_user_accounts_id_fk" FOREIGN KEY ("issued_by_user_id") REFERENCES "public"."user_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invitation_tokens" ADD CONSTRAINT "invitation_tokens_user_account_id_tenant_id_user_accounts_id_tenant_id_fk" FOREIGN KEY ("user_account_id","tenant_id") REFERENCES "public"."user_accounts"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seeding_assignments" ADD CONSTRAINT "seeding_assignments_campaign_id_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaigns"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seeding_assignments" ADD CONSTRAINT "seeding_assignments_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seeding_assignments" ADD CONSTRAINT "seeding_assignments_influencer_profile_id_influencer_profiles_id_fk" FOREIGN KEY ("influencer_profile_id") REFERENCES "public"."influencer_profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seeding_assignments" ADD CONSTRAINT "seeding_assignments_campaign_id_tenant_id_campaigns_id_tenant_id_fk" FOREIGN KEY ("campaign_id","tenant_id") REFERENCES "public"."campaigns"("id","tenant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_accounts" ADD CONSTRAINT "user_accounts_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "brand_notes_seeding_assignment_id_created_at_index" ON "brand_notes" USING btree ("seeding_assignment_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_applications_active" ON "campaign_applications" USING btree ("campaign_id","influencer_profile_id") WHERE "campaign_applications"."status" in ('submitted', 'shortlisted');--> statement-breakpoint
CREATE INDEX "campaigns_tenant_id_status_index" ON "campaigns" USING btree ("tenant_id","status");--> statement-breakpoint
CREATE INDEX "campaigns_status_created_at_index" ON "campaigns" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "content_submissions_tenant_id_submitted_at_index" ON "content_submissions" USING btree ("tenant_id","submitted_at");--> statement-breakpoint
CREATE INDEX "influencer_profiles_primary_channel_follower_count_index" ON "influencer_profiles" USING btree ("primary_channel","follower_count");--> statement-breakpoint
CREATE INDEX "influencer_profiles_reliability_grade_index" ON "influencer_profiles" USING btree ("reliability_grade");--> statement-breakpoint
CREATE INDEX "invitation_tokens_user_account_id_expires_at_index" ON "invitation_tokens" USING btree ("user_account_id","expires_at");--> statement-breakpoint
CREATE INDEX "seeding_assignments_campaign_id_status_display_order_index" ON "seeding_assignments" USING btree ("campaign_id","status","display_order");--> statement-breakpoint
CREATE INDEX "seeding_assignments_tenant_id_index" ON "seeding_assignments" USING btree ("tenant_id");--> statement-breakpoint
CREATE UNIQUE INDEX "seeding_assignments_active" ON "seeding_assignments" USING btree ("campaign_id","influencer_profile_id") WHERE "seeding_assignments"."status" not in ('rejected', 'cancelled');--> statement-breakpoint
CREATE INDEX "user_accounts_tenant_id_index" ON "user_accounts" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX "user_accounts_role_index" ON "user_accounts" USING btree ("role");
--> statement-breakpoint
CREATE ROLE pickly_brand NOLOGIN NOINHERIT;
--> statement-breakpoint
CREATE ROLE pickly_influencer NOLOGIN NOINHERIT;
--> statement-breakpoint
CREATE ROLE pickly_admin NOLOGIN NOINHERIT;
--> statement-breakpoint
CREATE ROLE pickly_shipping_reader NOLOGIN NOINHERIT;
--> statement-breakpoint
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE tenants FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON tenants FROM PUBLIC;
--> statement-breakpoint
ALTER TABLE user_accounts ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE user_accounts FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON user_accounts FROM PUBLIC;
--> statement-breakpoint
ALTER TABLE invitation_tokens ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE invitation_tokens FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON invitation_tokens FROM PUBLIC;
--> statement-breakpoint
ALTER TABLE brand_profiles ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE brand_profiles FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON brand_profiles FROM PUBLIC;
--> statement-breakpoint
ALTER TABLE influencer_profiles ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE influencer_profiles FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON influencer_profiles FROM PUBLIC;
--> statement-breakpoint
ALTER TABLE influencer_pii_vault ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE influencer_pii_vault FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON influencer_pii_vault FROM PUBLIC;
--> statement-breakpoint
ALTER TABLE campaigns ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE campaigns FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON campaigns FROM PUBLIC;
--> statement-breakpoint
ALTER TABLE campaign_applications ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE campaign_applications FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON campaign_applications FROM PUBLIC;
--> statement-breakpoint
ALTER TABLE seeding_assignments ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE seeding_assignments FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON seeding_assignments FROM PUBLIC;
--> statement-breakpoint
ALTER TABLE ai_recommendations ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE ai_recommendations FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON ai_recommendations FROM PUBLIC;
--> statement-breakpoint
ALTER TABLE brand_notes ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE brand_notes FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON brand_notes FROM PUBLIC;
--> statement-breakpoint
ALTER TABLE content_submissions ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE content_submissions FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON content_submissions FROM PUBLIC;
--> statement-breakpoint
ALTER TABLE daily_metric_snapshots ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE daily_metric_snapshots FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON daily_metric_snapshots FROM PUBLIC;
--> statement-breakpoint
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE audit_logs FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON audit_logs FROM PUBLIC;
--> statement-breakpoint
GRANT SELECT ON tenants TO pickly_admin;
--> statement-breakpoint
CREATE POLICY admin_select ON tenants FOR SELECT TO pickly_admin USING (true);
--> statement-breakpoint
GRANT INSERT ON tenants TO pickly_admin;
--> statement-breakpoint
CREATE POLICY admin_insert ON tenants FOR INSERT TO pickly_admin WITH CHECK (true);
--> statement-breakpoint
GRANT UPDATE ON tenants TO pickly_admin;
--> statement-breakpoint
CREATE POLICY admin_update ON tenants FOR UPDATE TO pickly_admin USING (true) WITH CHECK (true);
--> statement-breakpoint
GRANT SELECT ON user_accounts TO pickly_admin;
--> statement-breakpoint
CREATE POLICY admin_select ON user_accounts FOR SELECT TO pickly_admin USING (true);
--> statement-breakpoint
GRANT INSERT ON user_accounts TO pickly_admin;
--> statement-breakpoint
CREATE POLICY admin_insert ON user_accounts FOR INSERT TO pickly_admin WITH CHECK (true);
--> statement-breakpoint
GRANT UPDATE ON user_accounts TO pickly_admin;
--> statement-breakpoint
CREATE POLICY admin_update ON user_accounts FOR UPDATE TO pickly_admin USING (true) WITH CHECK (true);
--> statement-breakpoint
GRANT SELECT ON invitation_tokens TO pickly_admin;
--> statement-breakpoint
CREATE POLICY admin_select ON invitation_tokens FOR SELECT TO pickly_admin USING (true);
--> statement-breakpoint
GRANT INSERT ON invitation_tokens TO pickly_admin;
--> statement-breakpoint
CREATE POLICY admin_insert ON invitation_tokens FOR INSERT TO pickly_admin WITH CHECK (true);
--> statement-breakpoint
GRANT UPDATE ON invitation_tokens TO pickly_admin;
--> statement-breakpoint
CREATE POLICY admin_update ON invitation_tokens FOR UPDATE TO pickly_admin USING (true) WITH CHECK (true);
--> statement-breakpoint
GRANT SELECT ON brand_profiles TO pickly_admin;
--> statement-breakpoint
CREATE POLICY admin_select ON brand_profiles FOR SELECT TO pickly_admin USING (true);
--> statement-breakpoint
GRANT UPDATE ON brand_profiles TO pickly_admin;
--> statement-breakpoint
CREATE POLICY admin_update ON brand_profiles FOR UPDATE TO pickly_admin USING (true) WITH CHECK (true);
--> statement-breakpoint
GRANT SELECT ON influencer_profiles TO pickly_admin;
--> statement-breakpoint
CREATE POLICY admin_select ON influencer_profiles FOR SELECT TO pickly_admin USING (true);
--> statement-breakpoint
GRANT INSERT ON influencer_profiles TO pickly_admin;
--> statement-breakpoint
CREATE POLICY admin_insert ON influencer_profiles FOR INSERT TO pickly_admin WITH CHECK (true);
--> statement-breakpoint
GRANT UPDATE ON influencer_profiles TO pickly_admin;
--> statement-breakpoint
CREATE POLICY admin_update ON influencer_profiles FOR UPDATE TO pickly_admin USING (true) WITH CHECK (true);
--> statement-breakpoint
GRANT SELECT ON campaigns TO pickly_admin;
--> statement-breakpoint
CREATE POLICY admin_select ON campaigns FOR SELECT TO pickly_admin USING (true);
--> statement-breakpoint
GRANT UPDATE ON campaigns TO pickly_admin;
--> statement-breakpoint
CREATE POLICY admin_update ON campaigns FOR UPDATE TO pickly_admin USING (true) WITH CHECK (true);
--> statement-breakpoint
GRANT SELECT ON campaign_applications TO pickly_admin;
--> statement-breakpoint
CREATE POLICY admin_select ON campaign_applications FOR SELECT TO pickly_admin USING (true);
--> statement-breakpoint
GRANT UPDATE ON campaign_applications TO pickly_admin;
--> statement-breakpoint
CREATE POLICY admin_update ON campaign_applications FOR UPDATE TO pickly_admin USING (true) WITH CHECK (true);
--> statement-breakpoint
GRANT SELECT ON seeding_assignments TO pickly_admin;
--> statement-breakpoint
CREATE POLICY admin_select ON seeding_assignments FOR SELECT TO pickly_admin USING (true);
--> statement-breakpoint
GRANT INSERT ON seeding_assignments TO pickly_admin;
--> statement-breakpoint
CREATE POLICY admin_insert ON seeding_assignments FOR INSERT TO pickly_admin WITH CHECK (true);
--> statement-breakpoint
GRANT UPDATE ON seeding_assignments TO pickly_admin;
--> statement-breakpoint
CREATE POLICY admin_update ON seeding_assignments FOR UPDATE TO pickly_admin USING (true) WITH CHECK (true);
--> statement-breakpoint
GRANT SELECT ON ai_recommendations TO pickly_admin;
--> statement-breakpoint
CREATE POLICY admin_select ON ai_recommendations FOR SELECT TO pickly_admin USING (true);
--> statement-breakpoint
GRANT INSERT ON ai_recommendations TO pickly_admin;
--> statement-breakpoint
CREATE POLICY admin_insert ON ai_recommendations FOR INSERT TO pickly_admin WITH CHECK (true);
--> statement-breakpoint
GRANT UPDATE ON ai_recommendations TO pickly_admin;
--> statement-breakpoint
CREATE POLICY admin_update ON ai_recommendations FOR UPDATE TO pickly_admin USING (true) WITH CHECK (true);
--> statement-breakpoint
GRANT SELECT ON brand_notes TO pickly_admin;
--> statement-breakpoint
CREATE POLICY admin_select ON brand_notes FOR SELECT TO pickly_admin USING (true);
--> statement-breakpoint
GRANT SELECT ON content_submissions TO pickly_admin;
--> statement-breakpoint
CREATE POLICY admin_select ON content_submissions FOR SELECT TO pickly_admin USING (true);
--> statement-breakpoint
GRANT UPDATE ON content_submissions TO pickly_admin;
--> statement-breakpoint
CREATE POLICY admin_update ON content_submissions FOR UPDATE TO pickly_admin USING (true) WITH CHECK (true);
--> statement-breakpoint
GRANT SELECT ON daily_metric_snapshots TO pickly_admin;
--> statement-breakpoint
CREATE POLICY admin_select ON daily_metric_snapshots FOR SELECT TO pickly_admin USING (true);
--> statement-breakpoint
GRANT INSERT ON daily_metric_snapshots TO pickly_admin;
--> statement-breakpoint
CREATE POLICY admin_insert ON daily_metric_snapshots FOR INSERT TO pickly_admin WITH CHECK (true);
--> statement-breakpoint
GRANT UPDATE ON daily_metric_snapshots TO pickly_admin;
--> statement-breakpoint
CREATE POLICY admin_update ON daily_metric_snapshots FOR UPDATE TO pickly_admin USING (true) WITH CHECK (true);
--> statement-breakpoint
GRANT SELECT ON audit_logs TO pickly_admin;
--> statement-breakpoint
CREATE POLICY admin_select ON audit_logs FOR SELECT TO pickly_admin USING (true);
--> statement-breakpoint
GRANT INSERT ON audit_logs TO pickly_admin;
--> statement-breakpoint
CREATE POLICY admin_insert ON audit_logs FOR INSERT TO pickly_admin WITH CHECK (actor_user_id = nullif(current_setting('pickly.user_id', true),'')::uuid AND actor_role = 'admin');
--> statement-breakpoint
GRANT SELECT ON tenants TO pickly_brand;
--> statement-breakpoint
CREATE POLICY brand_select ON tenants FOR SELECT TO pickly_brand USING (id = nullif(current_setting('pickly.tenant_id', true),'')::uuid);
--> statement-breakpoint
GRANT SELECT ON user_accounts TO pickly_brand;
--> statement-breakpoint
CREATE POLICY brand_select ON user_accounts FOR SELECT TO pickly_brand USING (id = nullif(current_setting('pickly.user_id', true),'')::uuid);
--> statement-breakpoint
GRANT SELECT ON user_accounts TO pickly_influencer;
--> statement-breakpoint
CREATE POLICY influencer_select ON user_accounts FOR SELECT TO pickly_influencer USING (id = nullif(current_setting('pickly.user_id', true),'')::uuid);
--> statement-breakpoint
GRANT SELECT ON brand_profiles TO pickly_brand;
--> statement-breakpoint
CREATE POLICY brand_select ON brand_profiles FOR SELECT TO pickly_brand USING (tenant_id = nullif(current_setting('pickly.tenant_id', true),'')::uuid);
--> statement-breakpoint
GRANT SELECT ON campaigns TO pickly_brand;
--> statement-breakpoint
CREATE POLICY brand_select ON campaigns FOR SELECT TO pickly_brand USING (tenant_id = nullif(current_setting('pickly.tenant_id', true),'')::uuid);
--> statement-breakpoint
GRANT SELECT ON seeding_assignments TO pickly_brand;
--> statement-breakpoint
CREATE POLICY brand_select ON seeding_assignments FOR SELECT TO pickly_brand USING (tenant_id = nullif(current_setting('pickly.tenant_id', true),'')::uuid);
--> statement-breakpoint
GRANT SELECT ON brand_notes TO pickly_brand;
--> statement-breakpoint
CREATE POLICY brand_select ON brand_notes FOR SELECT TO pickly_brand USING (tenant_id = nullif(current_setting('pickly.tenant_id', true),'')::uuid);
--> statement-breakpoint
GRANT SELECT ON content_submissions TO pickly_brand;
--> statement-breakpoint
CREATE POLICY brand_select ON content_submissions FOR SELECT TO pickly_brand USING (tenant_id = nullif(current_setting('pickly.tenant_id', true),'')::uuid);
--> statement-breakpoint
GRANT SELECT ON daily_metric_snapshots TO pickly_brand;
--> statement-breakpoint
CREATE POLICY brand_select ON daily_metric_snapshots FOR SELECT TO pickly_brand USING (tenant_id = nullif(current_setting('pickly.tenant_id', true),'')::uuid);
--> statement-breakpoint
GRANT SELECT ON ai_recommendations TO pickly_brand;
--> statement-breakpoint
CREATE POLICY brand_select ON ai_recommendations FOR SELECT TO pickly_brand USING (seeding_assignment_id IN (SELECT id FROM seeding_assignments));
--> statement-breakpoint
GRANT SELECT (id,handle,primary_channel,channel_url,follower_count,categories,tone_tags,completed_campaigns_count,assigned_campaigns_count,no_show_count,fulfillment_rate,reliability_grade,avg_reach,avg_saves,avg_comments) ON influencer_profiles TO pickly_brand;
--> statement-breakpoint
CREATE POLICY brand_select ON influencer_profiles FOR SELECT TO pickly_brand USING (id IN (SELECT influencer_profile_id FROM seeding_assignments));
--> statement-breakpoint
GRANT INSERT ON brand_profiles TO pickly_brand;
--> statement-breakpoint
CREATE POLICY brand_insert ON brand_profiles FOR INSERT TO pickly_brand WITH CHECK (tenant_id = nullif(current_setting('pickly.tenant_id', true),'')::uuid);
--> statement-breakpoint
GRANT UPDATE (brand_name,industry,contact_name,contact_phone,product_summary,website_url,updated_at) ON brand_profiles TO pickly_brand;
--> statement-breakpoint
CREATE POLICY brand_update ON brand_profiles FOR UPDATE TO pickly_brand USING (tenant_id = nullif(current_setting('pickly.tenant_id', true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('pickly.tenant_id', true),'')::uuid);
--> statement-breakpoint
GRANT INSERT ON campaigns TO pickly_brand;
--> statement-breakpoint
CREATE POLICY brand_insert ON campaigns FOR INSERT TO pickly_brand WITH CHECK (tenant_id = nullif(current_setting('pickly.tenant_id', true),'')::uuid AND created_by_user_id = nullif(current_setting('pickly.user_id', true),'')::uuid AND status='pending_payment' AND payment_confirmed_at IS NULL AND payment_confirmed_by_user_id IS NULL);
--> statement-breakpoint
GRANT UPDATE (title,brand_tone_description,guideline_text,updated_at) ON campaigns TO pickly_brand;
--> statement-breakpoint
CREATE POLICY brand_update ON campaigns FOR UPDATE TO pickly_brand USING (tenant_id = nullif(current_setting('pickly.tenant_id', true),'')::uuid AND status='pending_payment') WITH CHECK (tenant_id = nullif(current_setting('pickly.tenant_id', true),'')::uuid AND status='pending_payment');
--> statement-breakpoint
GRANT UPDATE (status,brand_decision_reason,brand_decided_at,updated_at) ON seeding_assignments TO pickly_brand;
--> statement-breakpoint
CREATE POLICY brand_update ON seeding_assignments FOR UPDATE TO pickly_brand USING (tenant_id = nullif(current_setting('pickly.tenant_id', true),'')::uuid AND status='proposed') WITH CHECK (tenant_id = nullif(current_setting('pickly.tenant_id', true),'')::uuid AND status IN ('approved','rejected'));
--> statement-breakpoint
GRANT INSERT ON brand_notes TO pickly_brand;
--> statement-breakpoint
CREATE POLICY brand_insert ON brand_notes FOR INSERT TO pickly_brand WITH CHECK (tenant_id = nullif(current_setting('pickly.tenant_id', true),'')::uuid AND author_user_id = nullif(current_setting('pickly.user_id', true),'')::uuid);
--> statement-breakpoint
GRANT UPDATE (note_text,tracking_number,updated_at) ON brand_notes TO pickly_brand;
--> statement-breakpoint
CREATE POLICY brand_update ON brand_notes FOR UPDATE TO pickly_brand USING (tenant_id = nullif(current_setting('pickly.tenant_id', true),'')::uuid AND author_user_id = nullif(current_setting('pickly.user_id', true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('pickly.tenant_id', true),'')::uuid AND author_user_id = nullif(current_setting('pickly.user_id', true),'')::uuid);
--> statement-breakpoint
GRANT SELECT ON influencer_profiles TO pickly_influencer;
--> statement-breakpoint
CREATE POLICY influencer_select ON influencer_profiles FOR SELECT TO pickly_influencer USING (user_account_id = nullif(current_setting('pickly.user_id', true),'')::uuid);
--> statement-breakpoint
GRANT UPDATE (handle,primary_channel,channel_url,follower_count,categories,tone_tags,updated_at) ON influencer_profiles TO pickly_influencer;
--> statement-breakpoint
CREATE POLICY influencer_update ON influencer_profiles FOR UPDATE TO pickly_influencer USING (user_account_id = nullif(current_setting('pickly.user_id', true),'')::uuid) WITH CHECK (user_account_id = nullif(current_setting('pickly.user_id', true),'')::uuid);
--> statement-breakpoint
GRANT SELECT ON influencer_pii_vault TO pickly_influencer;
--> statement-breakpoint
CREATE POLICY influencer_select ON influencer_pii_vault FOR SELECT TO pickly_influencer USING (influencer_profile_id IN (SELECT id FROM influencer_profiles WHERE user_account_id = nullif(current_setting('pickly.user_id', true),'')::uuid));
--> statement-breakpoint
GRANT INSERT ON influencer_pii_vault TO pickly_influencer;
--> statement-breakpoint
CREATE POLICY influencer_insert ON influencer_pii_vault FOR INSERT TO pickly_influencer WITH CHECK (influencer_profile_id IN (SELECT id FROM influencer_profiles WHERE user_account_id = nullif(current_setting('pickly.user_id', true),'')::uuid));
--> statement-breakpoint
GRANT UPDATE (legal_name_enc,phone_enc,postal_code_enc,address_enc,key_version,cross_border_consent_version,cross_border_consented_at,retention_expires_at,updated_at) ON influencer_pii_vault TO pickly_influencer;
--> statement-breakpoint
CREATE POLICY influencer_update ON influencer_pii_vault FOR UPDATE TO pickly_influencer USING (influencer_profile_id IN (SELECT id FROM influencer_profiles WHERE user_account_id = nullif(current_setting('pickly.user_id', true),'')::uuid)) WITH CHECK (influencer_profile_id IN (SELECT id FROM influencer_profiles WHERE user_account_id = nullif(current_setting('pickly.user_id', true),'')::uuid));
--> statement-breakpoint
GRANT SELECT (id,title,campaign_type,target_influencer_count,target_channel,required_hashtags,guideline_text,desired_start_date,desired_end_date,status) ON campaigns TO pickly_influencer;
--> statement-breakpoint
CREATE POLICY influencer_select ON campaigns FOR SELECT TO pickly_influencer USING (status IN ('recruiting','in_progress'));
--> statement-breakpoint
GRANT SELECT ON campaign_applications TO pickly_influencer;
--> statement-breakpoint
CREATE POLICY influencer_select ON campaign_applications FOR SELECT TO pickly_influencer USING (influencer_profile_id IN (SELECT id FROM influencer_profiles WHERE user_account_id = nullif(current_setting('pickly.user_id', true),'')::uuid));
--> statement-breakpoint
GRANT INSERT ON campaign_applications TO pickly_influencer;
--> statement-breakpoint
CREATE POLICY influencer_insert ON campaign_applications FOR INSERT TO pickly_influencer WITH CHECK (influencer_profile_id IN (SELECT id FROM influencer_profiles WHERE user_account_id = nullif(current_setting('pickly.user_id', true),'')::uuid) AND status='submitted' AND EXISTS (SELECT 1 FROM campaigns WHERE id=campaign_applications.campaign_id AND status='recruiting'));
--> statement-breakpoint
GRANT UPDATE (status,updated_at) ON campaign_applications TO pickly_influencer;
--> statement-breakpoint
CREATE POLICY influencer_update ON campaign_applications FOR UPDATE TO pickly_influencer USING (influencer_profile_id IN (SELECT id FROM influencer_profiles WHERE user_account_id = nullif(current_setting('pickly.user_id', true),'')::uuid) AND status='submitted') WITH CHECK (influencer_profile_id IN (SELECT id FROM influencer_profiles WHERE user_account_id = nullif(current_setting('pickly.user_id', true),'')::uuid) AND status='withdrawn');
--> statement-breakpoint
GRANT SELECT ON seeding_assignments TO pickly_influencer;
--> statement-breakpoint
CREATE POLICY influencer_select ON seeding_assignments FOR SELECT TO pickly_influencer USING (influencer_profile_id IN (SELECT id FROM influencer_profiles WHERE user_account_id = nullif(current_setting('pickly.user_id', true),'')::uuid));
--> statement-breakpoint
GRANT UPDATE (received_confirmed_at,updated_at) ON seeding_assignments TO pickly_influencer;
--> statement-breakpoint
CREATE POLICY influencer_update ON seeding_assignments FOR UPDATE TO pickly_influencer USING (influencer_profile_id IN (SELECT id FROM influencer_profiles WHERE user_account_id = nullif(current_setting('pickly.user_id', true),'')::uuid) AND status='fulfilled') WITH CHECK (influencer_profile_id IN (SELECT id FROM influencer_profiles WHERE user_account_id = nullif(current_setting('pickly.user_id', true),'')::uuid) AND status='fulfilled');
--> statement-breakpoint
GRANT SELECT ON content_submissions TO pickly_influencer;
--> statement-breakpoint
CREATE POLICY influencer_select ON content_submissions FOR SELECT TO pickly_influencer USING (seeding_assignment_id IN (SELECT id FROM seeding_assignments));
--> statement-breakpoint
GRANT INSERT ON content_submissions TO pickly_influencer;
--> statement-breakpoint
CREATE POLICY influencer_insert ON content_submissions FOR INSERT TO pickly_influencer WITH CHECK (seeding_assignment_id IN (SELECT id FROM seeding_assignments) AND pr_review_status='pending' AND reviewed_by_user_id IS NULL AND reviewed_at IS NULL AND pr_review_note IS NULL);
--> statement-breakpoint
GRANT SELECT ON influencer_pii_vault TO pickly_shipping_reader;
--> statement-breakpoint
CREATE POLICY shipping_reader_select ON influencer_pii_vault FOR SELECT TO pickly_shipping_reader USING (true);
--> statement-breakpoint
GRANT SELECT ON user_accounts TO pickly_shipping_reader;
--> statement-breakpoint
CREATE POLICY shipping_reader_select ON user_accounts FOR SELECT TO pickly_shipping_reader USING (true);
--> statement-breakpoint
GRANT INSERT ON audit_logs TO pickly_shipping_reader;
--> statement-breakpoint
CREATE POLICY shipping_reader_insert ON audit_logs FOR INSERT TO pickly_shipping_reader WITH CHECK (actor_user_id = nullif(current_setting('pickly.user_id', true),'')::uuid AND actor_role='admin' AND action='shipping.read');
--> statement-breakpoint
CREATE SCHEMA pickly_private;
--> statement-breakpoint
REVOKE ALL ON SCHEMA pickly_private FROM PUBLIC;
--> statement-breakpoint
GRANT USAGE ON SCHEMA pickly_private TO pickly_admin, pickly_shipping_reader;
--> statement-breakpoint
CREATE FUNCTION pickly_private.shipping_read(profile uuid) RETURNS SETOF public.influencer_pii_vault
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.user_accounts WHERE id=nullif(current_setting('pickly.user_id', true),'')::uuid AND role='admin' AND is_active AND has_shipping_access)
  THEN RAISE EXCEPTION 'Access denied' USING ERRCODE='42501'; END IF;
  RETURN QUERY SELECT * FROM public.influencer_pii_vault WHERE influencer_profile_id=profile;
  IF FOUND THEN INSERT INTO public.audit_logs(actor_user_id,actor_role,action,target_table,target_id)
    VALUES (nullif(current_setting('pickly.user_id', true),'')::uuid,'admin','shipping.read','influencer_pii_vault',profile); END IF;
END; $$;
--> statement-breakpoint
ALTER FUNCTION pickly_private.shipping_read(uuid) OWNER TO pickly_shipping_reader;
--> statement-breakpoint
REVOKE ALL ON FUNCTION pickly_private.shipping_read(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION pickly_private.shipping_read(uuid) TO pickly_admin;
