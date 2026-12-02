import { pgEnum } from "drizzle-orm/pg-core";

export const userRole = pgEnum("user_role", ["brand", "influencer", "admin"]);
export const localeCode = pgEnum("locale_code", ["ko", "ja"]);
export const industryType = pgEnum("industry_type", [
  "cosmetics",
  "beauty_salon",
  "dermatology",
  "restaurant",
  "other",
]);
export const campaignType = pgEnum("campaign_type", [
  "product_shipping",
  "store_visit",
]);
export const snsChannel = pgEnum("sns_channel", ["instagram", "tiktok"]);
export const campaignStatus = pgEnum("campaign_status", [
  "pending_payment",
  "recruiting",
  "in_progress",
  "completed",
  "cancelled",
]);
export const applicationStatus = pgEnum("application_status", [
  "submitted",
  "shortlisted",
  "rejected",
  "withdrawn",
]);
export const assignmentStatus = pgEnum("assignment_status", [
  "proposed",
  "approved",
  "rejected",
  "awaiting_fulfillment",
  "fulfilled",
  "uploaded",
  "overdue",
  "cancelled",
]);
export const prReviewStatus = pgEnum("pr_review_status", [
  "pending",
  "passed",
  "revision_requested",
]);
export const reliabilityGrade = pgEnum("reliability_grade", [
  "high",
  "normal",
  "caution",
]);
export const tenantStatus = pgEnum("tenant_status", ["active", "suspended"]);
