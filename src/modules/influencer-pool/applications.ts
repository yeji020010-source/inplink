import "server-only";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import {
  withDbContext,
  appendAuditLog,
  type DbActor,
  type DbTx,
} from "../../db/context";
import { influencerPiiVault, influencerProfiles } from "../../db/schema";
import { encryptPii, decryptPii } from "../pii-vault/crypto";
import { AccessError } from "../auth-access/service";

const line = z.string().trim().min(1).max(200);
const address = z.object({
  fullName: line.max(100),
  phoneNumber: z.string().regex(/^\+?[0-9][0-9 ()-]{6,24}$/),
  postalCode: z.string().regex(/^\d{3}-?\d{4}$/),
  prefecture: line,
  addressLine1: line,
  addressLine2: z.string().max(200).optional(),
  piiConsentAgreed: z.literal(true),
});
type Address = z.infer<typeof address>;
async function profile(tx: DbTx, actor: DbActor) {
  if (actor.role !== "influencer") throw new AccessError(403);
  const [p] = await tx
    .select({ id: influencerProfiles.id, handle: influencerProfiles.handle })
    .from(influencerProfiles)
    .where(eq(influencerProfiles.userAccountId, actor.userId));
  if (!p) throw new AccessError(404);
  return p;
}
async function saveAddress(
  tx: DbTx,
  actor: DbActor,
  profileId: string,
  v: Address,
) {
  const values = {
    legalNameEnc: encryptPii(v.fullName),
    phoneEnc: encryptPii(v.phoneNumber),
    postalCodeEnc: encryptPii(v.postalCode),
    addressEnc: encryptPii(
      JSON.stringify({
        prefecture: v.prefecture,
        addressLine1: v.addressLine1,
        addressLine2: v.addressLine2 ?? "",
      }),
    ),
    crossBorderConsentVersion: "v1",
    crossBorderConsentedAt: new Date(),
    updatedAt: new Date(),
  };
  await tx
    .insert(influencerPiiVault)
    .values({ influencerProfileId: profileId, ...values })
    .onConflictDoUpdate({
      target: influencerPiiVault.influencerProfileId,
      set: values,
    });
  await appendAuditLog(tx, {
    actorUserId: actor.userId,
    actorRole: actor.role,
    action: "pii.save",
    targetTable: "influencer_pii_vault",
    targetId: profileId,
  });
}
export function writeAddress(actor: DbActor, input: unknown) {
  const v = address.parse(input);
  return withDbContext(actor, async (tx) => {
    const p = await profile(tx, actor);
    await saveAddress(tx, actor, p.id, v);
    return { saved: true };
  });
}
export function ownProfile(actor: DbActor) {
  return withDbContext(actor, async (tx) => {
    const p = await profile(tx, actor);
    const [vault] = await tx
      .select()
      .from(influencerPiiVault)
      .where(eq(influencerPiiVault.influencerProfileId, p.id));
    if (!vault) return { ...p, shippingPii: null };
    const rawAddress = decryptPii(vault.addressEnc);
    let lines: {
      prefecture: string;
      addressLine1: string;
      addressLine2?: string;
    };
    try {
      lines = JSON.parse(rawAddress);
    } catch {
      lines = { prefecture: "", addressLine1: rawAddress };
    }
    return {
      ...p,
      shippingPii: {
        fullName: decryptPii(vault.legalNameEnc),
        phoneNumber: decryptPii(vault.phoneEnc),
        postalCode: decryptPii(vault.postalCodeEnc),
        ...lines,
      },
    };
  });
}
export function offers(actor: DbActor, id?: string) {
  if (id) z.uuid().parse(id);
  return withDbContext(actor, async (tx) => {
    const p = await profile(tx, actor);
    const result = await tx.execute<{
      id: string;
      title: string;
      type: string;
      channel: string;
      guideline: string;
      hashtags: string[];
      start: string;
      end: string;
      count: number;
      applied: boolean;
      address: boolean;
    }>(sql`select c.id,c.title,c.campaign_type as type,c.target_channel as channel,c.guideline_text as guideline,c.required_hashtags as hashtags,c.desired_start_date::text as start,c.desired_end_date::text as end,c.target_influencer_count as count,
      exists(select 1 from campaign_applications a where a.campaign_id=c.id and a.influencer_profile_id=${p.id} and a.status in ('submitted','shortlisted')) as applied,
      exists(select 1 from influencer_pii_vault where influencer_profile_id=${p.id}) as address from campaigns c where ${id ? sql`c.id=${id} and (c.status='recruiting' or exists(select 1 from campaign_applications a where a.campaign_id=c.id))` : sql`c.status='recruiting'`} order by c.desired_start_date,c.id`);
    if (id && !result.rowCount) throw new AccessError(404);
    return result.rows;
  });
}
export function applyForCampaign(actor: DbActor, id: string, input: unknown) {
  z.uuid().parse(id);
  const v = z
    .object({
      idempotencyKey: z.uuid(),
      message: z.string().trim().max(2000).optional(),
      shippingPii: address.optional(),
    })
    .parse(input);
  return withDbContext(actor, async (tx) => {
    const p = await profile(tx, actor);
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${p.id},0))`,
    );
    const replay = await tx.execute(
      sql`select id,campaign_id from campaign_applications where influencer_profile_id=${p.id} and idempotency_key=${v.idempotencyKey}`,
    );
    if (replay.rowCount) {
      if (replay.rows[0].campaign_id !== id) throw new AccessError(409);
      return { application: replay.rows[0].id, idempotentReplay: true };
    }
    const [offer] = (
      await tx.execute(
        sql`select campaign_type,status from campaigns where id=${id}`,
      )
    ).rows;
    if (!offer) throw new AccessError(404);
    if (offer.status !== "recruiting") throw new AccessError(409);
    const existing = await tx.execute(
      sql`select id from campaign_applications where campaign_id=${id} and influencer_profile_id=${p.id} and status in ('submitted','shortlisted')`,
    );
    if (existing.rowCount) throw new AccessError(409, "ALREADY_APPLIED");
    if (v.shippingPii) await saveAddress(tx, actor, p.id, v.shippingPii);
    if (
      offer.campaign_type === "product_shipping" &&
      !(
        await tx.execute(
          sql`select id from influencer_pii_vault where influencer_profile_id=${p.id}`,
        )
      ).rowCount
    )
      throw new AccessError(400, "ADDRESS_REQUIRED");
    const {
      rows: [app],
    } = await tx.execute<{ id: string }>(
      sql`insert into campaign_applications(campaign_id,influencer_profile_id,idempotency_key,pitch_message) values(${id},${p.id},${v.idempotencyKey},${v.message ?? null}) returning id`,
    );
    await appendAuditLog(tx, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      action: "application.submit",
      targetTable: "campaign_applications",
      targetId: app.id,
    });
    return { application: app.id, idempotentReplay: false };
  });
}
export function applicants(actor: DbActor, id: string) {
  if (actor.role !== "admin") throw new AccessError(403);
  z.uuid().parse(id);
  return withDbContext(
    actor,
    async (tx) =>
      (
        await tx.execute<{
          id: string;
          handle: string;
          channel: string;
          followers: number;
          message: string;
          status: string;
          hasShippingAddress: boolean;
        }>(
          sql`select a.id,p.handle,p.primary_channel as channel,p.follower_count as followers,a.pitch_message as message,a.status,pickly_private.has_address(p.id) as "hasShippingAddress" from campaign_applications a join influencer_profiles p on p.id=a.influencer_profile_id where a.campaign_id=${id} order by a.submitted_at desc`,
        )
      ).rows,
  );
}
