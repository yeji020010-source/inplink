import "server-only";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { withDbContext, type DbActor, appendAuditLog } from "../../db/context";
import { AccessError } from "../auth-access/service";

const field = (max: number) => z.string().trim().min(1).max(max);
export const profileInput = z
  .object({
    brandName: field(100),
    industryCategory: z.enum([
      "cosmetics",
      "beauty_salon",
      "dermatology",
      "restaurant",
      "other",
    ]),
    contactName: field(80),
    contactPhone: z.string().regex(/^[+0-9 ()-]{6,30}$/),
    productSummary: field(2000),
  })
  .strict();
export const campaignInput = z
  .object({
    idempotencyKey: z.uuid(),
    title: field(160),
    campaignType: z.enum(["product_shipping", "store_visit"]),
    targetCount: z.number().int().min(1).max(500),
    channels: z.array(z.enum(["instagram", "tiktok"])).length(1),
    brandToneDescription: field(1000),
    guidelines: field(4000),
    hashtags: z.array(field(80)).max(30),
    desiredStartDate: z.iso.date(),
    desiredEndDate: z.iso.date(),
    prDisclosureAgreed: z.literal(true),
    prPolicyVersion: z.literal("v1"),
  })
  .strict()
  .refine(
    (v) =>
      v.desiredStartDate <= v.desiredEndDate &&
      v.desiredStartDate >=
        new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(
          new Date(),
        ),
    { path: ["desiredStartDate"] },
  );
const profileFields = sql`id,brand_name as "brandName",industry as "industryCategory",contact_name as "contactName",contact_phone as "contactPhone",product_summary as "productSummary"`;
const summary = sql`id,title,campaign_type as "campaignType",target_influencer_count as "targetCount",target_channel as "channel",desired_start_date::text as "desiredStartDate",desired_end_date::text as "desiredEndDate",status,created_at as "createdAt"`;
export type BrandProfile = {
  id: string;
  brandName: string;
  industryCategory: string;
  contactName: string;
  contactPhone: string;
  productSummary: string;
};
export type CampaignSummary = {
  id: string;
  title: string;
  campaignType: string;
  targetCount: number;
  channel: string;
  desiredStartDate: string;
  desiredEndDate: string;
  status: string;
  createdAt: string;
};
export function getBrandProfile(actor: DbActor) {
  return withDbContext(
    actor,
    async (tx) =>
      (
        await tx.execute<BrandProfile>(
          sql`select ${profileFields} from brand_profiles where tenant_id=${actor.tenantId}`,
        )
      ).rows[0] ?? null,
  );
}
export function upsertBrandProfile(actor: DbActor, input: unknown) {
  const v = profileInput.parse(input);
  return withDbContext(actor, async (tx) => {
    const {
      rows: [profile],
    } = await tx.execute<BrandProfile>(
      sql`insert into brand_profiles(tenant_id,brand_name,industry,contact_name,contact_phone,product_summary) values(${actor.tenantId},${v.brandName},${v.industryCategory},${v.contactName},${v.contactPhone},${v.productSummary}) on conflict(tenant_id) do update set brand_name=excluded.brand_name,industry=excluded.industry,contact_name=excluded.contact_name,contact_phone=excluded.contact_phone,product_summary=excluded.product_summary,updated_at=now() returning ${profileFields}`,
    );
    await appendAuditLog(tx, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      tenantId: actor.tenantId,
      action: "profile.save",
      targetTable: "brand_profiles",
      targetId: profile.id,
    });
    return profile;
  });
}
export function listBrandCampaigns(actor: DbActor) {
  return withDbContext(
    actor,
    async (tx) =>
      (
        await tx.execute<CampaignSummary>(
          sql`select ${summary} from campaigns where tenant_id=${actor.tenantId} order by created_at desc,id desc`,
        )
      ).rows,
  );
}
export function createBrandCampaign(actor: DbActor, input: unknown) {
  const v = campaignInput.parse(input);
  return withDbContext(actor, async (tx) => {
    if (
      !(
        await tx.execute(
          sql`select id from brand_profiles where tenant_id=${actor.tenantId}`,
        )
      ).rowCount
    )
      throw new AccessError(409);
    const created =
      await tx.execute<CampaignSummary>(sql`insert into campaigns(tenant_id,idempotency_key,title,campaign_type,target_influencer_count,target_channel,brand_tone_description,guideline_text,required_hashtags,pr_disclosure_agreed,pr_disclosure_agreed_at,pr_disclosure_version,desired_start_date,desired_end_date,created_by_user_id)
      values(${actor.tenantId},${v.idempotencyKey},${v.title},${v.campaignType},${v.targetCount},${v.channels[0]},${v.brandToneDescription},${v.guidelines},array(select jsonb_array_elements_text(${JSON.stringify(v.hashtags)}::jsonb)),true,now(),${v.prPolicyVersion},${v.desiredStartDate},${v.desiredEndDate},${actor.userId}) on conflict(tenant_id,idempotency_key) do nothing returning ${summary}`);
    if (!created.rowCount) {
      const existing = await tx.execute<CampaignSummary>(
        sql`select ${summary} from campaigns where tenant_id=${actor.tenantId} and idempotency_key=${v.idempotencyKey}`,
      );
      return { campaign: existing.rows[0], created: false };
    }
    await appendAuditLog(tx, {
      actorUserId: actor.userId,
      actorRole: "brand",
      tenantId: actor.tenantId,
      action: "campaign.create",
      targetTable: "campaigns",
      targetId: created.rows[0].id,
    });
    return { campaign: created.rows[0], created: true };
  });
}
