import { sql } from "drizzle-orm";
import {
  pgTable,
  uuid,
  text,
  boolean,
  timestamp,
  integer,
  numeric,
  date,
  jsonb,
  check,
  index,
  unique,
  uniqueIndex,
  foreignKey,
} from "drizzle-orm/pg-core";
import * as enums from "./enums";

export const tenants = pgTable("tenants", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  status: enums.tenantStatus("status").notNull().default("active"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const userAccounts = pgTable(
  "user_accounts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id").references(() => tenants.id),
    email: text("email").notNull().unique(),
    role: enums.userRole("role").notNull(),
    preferredLocale: enums.localeCode("preferred_locale").notNull(),
    hasShippingAccess: boolean("has_shipping_access").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index().on(t.tenantId),
    index().on(t.role),
    unique().on(t.id, t.tenantId),
    check(
      "user_accounts_constraint_3",
      sql`role <> 'brand' or tenant_id is not null`,
    ),
    check(
      "user_accounts_constraint_4",
      sql`not has_shipping_access or role = 'admin'`,
    ),
  ],
);

export const invitationTokens = pgTable(
  "invitation_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userAccountId: uuid("user_account_id")
      .notNull()
      .references(() => userAccounts.id),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    issuedByUserId: uuid("issued_by_user_id")
      .notNull()
      .references(() => userAccounts.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index().on(t.userAccountId, t.expiresAt),
    foreignKey({
      columns: [t.userAccountId, t.tenantId],
      foreignColumns: [userAccounts.id, userAccounts.tenantId],
    }),
  ],
);

export const brandProfiles = pgTable("brand_profiles", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id")
    .notNull()
    .unique()
    .references(() => tenants.id),
  brandName: text("brand_name").notNull(),
  industry: enums.industryType("industry").notNull(),
  contactName: text("contact_name").notNull(),
  contactPhone: text("contact_phone").notNull(),
  productSummary: text("product_summary").notNull(),
  websiteUrl: text("website_url"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const influencerProfiles = pgTable(
  "influencer_profiles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userAccountId: uuid("user_account_id")
      .notNull()
      .unique()
      .references(() => userAccounts.id),
    handle: text("handle").notNull(),
    primaryChannel: enums.snsChannel("primary_channel").notNull(),
    channelUrl: text("channel_url").notNull(),
    followerCount: integer("follower_count").notNull().default(0),
    categories: text("categories").array().notNull().default([]),
    toneTags: text("tone_tags").array().notNull().default([]),
    completedCampaignsCount: integer("completed_campaigns_count")
      .notNull()
      .default(0),
    assignedCampaignsCount: integer("assigned_campaigns_count")
      .notNull()
      .default(0),
    noShowCount: integer("no_show_count").notNull().default(0),
    fulfillmentRate: numeric("fulfillment_rate", { precision: 5, scale: 2 })
      .notNull()
      .default("0"),
    reliabilityGrade: enums
      .reliabilityGrade("reliability_grade")
      .notNull()
      .default("normal"),
    avgReach: integer("avg_reach").notNull().default(0),
    avgSaves: integer("avg_saves").notNull().default(0),
    avgComments: integer("avg_comments").notNull().default(0),
    isBlacklisted: boolean("is_blacklisted").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index().on(t.primaryChannel, t.followerCount),
    index().on(t.reliabilityGrade),
  ],
);

export const influencerPiiVault = pgTable("influencer_pii_vault", {
  id: uuid("id").defaultRandom().primaryKey(),
  influencerProfileId: uuid("influencer_profile_id")
    .notNull()
    .unique()
    .references(() => influencerProfiles.id),
  legalNameEnc: text("legal_name_enc").notNull(),
  phoneEnc: text("phone_enc").notNull(),
  postalCodeEnc: text("postal_code_enc").notNull(),
  addressEnc: text("address_enc").notNull(),
  keyVersion: text("key_version").notNull().default("v1"),
  crossBorderConsentVersion: text("cross_border_consent_version").notNull(),
  crossBorderConsentedAt: timestamp("cross_border_consented_at", {
    withTimezone: true,
  }).notNull(),
  retentionExpiresAt: timestamp("retention_expires_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const campaigns = pgTable(
  "campaigns",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id),
    title: text("title").notNull(),
    campaignType: enums.campaignType("campaign_type").notNull(),
    targetInfluencerCount: integer("target_influencer_count").notNull(),
    targetChannel: enums.snsChannel("target_channel").notNull(),
    brandToneDescription: text("brand_tone_description").notNull(),
    requiredHashtags: text("required_hashtags").array().notNull().default([]),
    guidelineText: text("guideline_text").notNull(),
    prDisclosureAgreed: boolean("pr_disclosure_agreed").notNull(),
    prDisclosureAgreedAt: timestamp("pr_disclosure_agreed_at", {
      withTimezone: true,
    }).notNull(),
    prDisclosureVersion: text("pr_disclosure_version").notNull(),
    desiredStartDate: date("desired_start_date").notNull(),
    desiredEndDate: date("desired_end_date").notNull(),
    status: enums.campaignStatus("status").notNull().default("pending_payment"),
    paymentConfirmedAt: timestamp("payment_confirmed_at", {
      withTimezone: true,
    }),
    paymentConfirmedByUserId: uuid("payment_confirmed_by_user_id").references(
      () => userAccounts.id,
    ),
    hasUnreadBrandUpdate: boolean("has_unread_brand_update")
      .notNull()
      .default(false),
    createdByUserId: uuid("created_by_user_id")
      .notNull()
      .references(() => userAccounts.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index().on(t.tenantId, t.status),
    index().on(t.status, t.createdAt),
    unique().on(t.id, t.tenantId),
    check("campaigns_constraint_3", sql`target_influencer_count > 0`),
    check("campaigns_constraint_4", sql`pr_disclosure_agreed`),
    check(
      "campaigns_constraint_5",
      sql`desired_end_date >= desired_start_date`,
    ),
  ],
);

export const campaignApplications = pgTable(
  "campaign_applications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => campaigns.id),
    influencerProfileId: uuid("influencer_profile_id")
      .notNull()
      .references(() => influencerProfiles.id),
    status: enums.applicationStatus("status").notNull().default("submitted"),
    pitchMessage: text("pitch_message"),
    submittedAt: timestamp("submitted_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("campaign_applications_active")
      .on(t.campaignId, t.influencerProfileId)
      .where(sql`${t.status} in ('submitted', 'shortlisted')`),
  ],
);

export const seedingAssignments = pgTable(
  "seeding_assignments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => campaigns.id),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id),
    influencerProfileId: uuid("influencer_profile_id")
      .notNull()
      .references(() => influencerProfiles.id),
    status: enums.assignmentStatus("status").notNull().default("proposed"),
    displayOrder: integer("display_order").notNull().default(0),
    brandDecisionReason: text("brand_decision_reason"),
    brandDecidedAt: timestamp("brand_decided_at", { withTimezone: true }),
    fulfillmentTrackingCode: text("fulfillment_tracking_code"),
    visitScheduledAt: timestamp("visit_scheduled_at", { withTimezone: true }),
    receivedConfirmedAt: timestamp("received_confirmed_at", {
      withTimezone: true,
    }),
    uploadDueDate: date("upload_due_date"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index().on(t.campaignId, t.status, t.displayOrder),
    index().on(t.tenantId),
    unique().on(t.id, t.tenantId),
    foreignKey({
      columns: [t.campaignId, t.tenantId],
      foreignColumns: [campaigns.id, campaigns.tenantId],
    }),
    uniqueIndex("seeding_assignments_active")
      .on(t.campaignId, t.influencerProfileId)
      .where(sql`${t.status} not in ('rejected', 'cancelled')`),
  ],
);

export const aiRecommendations = pgTable("ai_recommendations", {
  id: uuid("id").defaultRandom().primaryKey(),
  seedingAssignmentId: uuid("seeding_assignment_id")
    .notNull()
    .unique()
    .references(() => seedingAssignments.id),
  fitScore: numeric("fit_score", { precision: 5, scale: 2 }).notNull(),
  reasonKo: text("reason_ko").notNull(),
  isFallbackRuleBased: boolean("is_fallback_rule_based")
    .notNull()
    .default(false),
  modelName: text("model_name").notNull(),
  inputSnapshotHash: text("input_snapshot_hash").notNull(),
  generatedAt: timestamp("generated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const brandNotes = pgTable(
  "brand_notes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    seedingAssignmentId: uuid("seeding_assignment_id")
      .notNull()
      .references(() => seedingAssignments.id),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id),
    authorUserId: uuid("author_user_id")
      .notNull()
      .references(() => userAccounts.id),
    trackingNumber: text("tracking_number"),
    noteText: text("note_text").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index().on(t.seedingAssignmentId, t.createdAt),
    foreignKey({
      columns: [t.seedingAssignmentId, t.tenantId],
      foreignColumns: [seedingAssignments.id, seedingAssignments.tenantId],
    }),
  ],
);

export const contentSubmissions = pgTable(
  "content_submissions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    seedingAssignmentId: uuid("seeding_assignment_id")
      .notNull()
      .references(() => seedingAssignments.id),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id),
    postUrl: text("post_url").notNull(),
    prReviewStatus: enums
      .prReviewStatus("pr_review_status")
      .notNull()
      .default("pending"),
    prReviewNote: text("pr_review_note"),
    reviewedByUserId: uuid("reviewed_by_user_id").references(
      () => userAccounts.id,
    ),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    submittedAt: timestamp("submitted_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index().on(t.tenantId, t.submittedAt),
    unique().on(t.id, t.tenantId),
    foreignKey({
      columns: [t.seedingAssignmentId, t.tenantId],
      foreignColumns: [seedingAssignments.id, seedingAssignments.tenantId],
    }),
  ],
);

export const dailyMetricSnapshots = pgTable(
  "daily_metric_snapshots",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    contentSubmissionId: uuid("content_submission_id")
      .notNull()
      .references(() => contentSubmissions.id),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id),
    snapshotDate: date("snapshot_date").notNull(),
    viewsCount: integer("views_count").notNull().default(0),
    reachCount: integer("reach_count").notNull().default(0),
    savesCount: integer("saves_count").notNull().default(0),
    commentsCount: integer("comments_count").notNull().default(0),
    likesCount: integer("likes_count").notNull().default(0),
    recordedByUserId: uuid("recorded_by_user_id")
      .notNull()
      .references(() => userAccounts.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    foreignKey({
      columns: [t.contentSubmissionId, t.tenantId],
      foreignColumns: [contentSubmissions.id, contentSubmissions.tenantId],
    }),
    unique().on(t.contentSubmissionId, t.snapshotDate),
  ],
);

export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  actorUserId: uuid("actor_user_id").references(() => userAccounts.id),
  actorRole: text("actor_role").notNull(),
  tenantId: uuid("tenant_id").references(() => tenants.id),
  action: text("action").notNull(),
  targetTable: text("target_table").notNull(),
  targetId: uuid("target_id").notNull(),
  metadata: jsonb("metadata").notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export * from "./enums";
