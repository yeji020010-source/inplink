import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import {
  withDbContext,
  appendAuditLog,
  type DbActor,
  type DbTx,
} from "../../db/context";
import { campaigns, influencerProfiles, userAccounts } from "../../db/schema";
import { AccessError } from "../auth-access/service";

export const uuid = (id: string) => z.uuid().parse(id);
const keyInput = z.object({
  idempotencyKey: z.uuid(),
  memo: z.string().max(500).optional(),
});
const peopleInput = z
  .object({
    idempotencyKey: z.uuid().optional(),
    email: z.email().max(254).optional(),
    handle: z.string().trim().min(1).max(80),
    primaryChannel: z.enum(["instagram", "tiktok"]),
    channelUrl: z.url({ protocol: /^https$/ }),
    followerCount: z.number().int().nonnegative(),
    categories: z.array(z.string().max(80)).max(20).default([]),
    toneTags: z.array(z.string().max(80)).max(20).default([]),
    assignedCampaignsCount: z.number().int().nonnegative(),
    completedCampaignsCount: z.number().int().nonnegative(),
    noShowCount: z.number().int().nonnegative(),
  })
  .strict()
  .refine(
    (v) =>
      v.completedCampaignsCount + v.noShowCount <= v.assignedCampaignsCount,
  );
const personColumns = {
  id: influencerProfiles.id,
  handle: influencerProfiles.handle,
  primaryChannel: influencerProfiles.primaryChannel,
  channelUrl: influencerProfiles.channelUrl,
  followerCount: influencerProfiles.followerCount,
  categories: influencerProfiles.categories,
  toneTags: influencerProfiles.toneTags,
  assignedCampaignsCount: influencerProfiles.assignedCampaignsCount,
  completedCampaignsCount: influencerProfiles.completedCampaignsCount,
  noShowCount: influencerProfiles.noShowCount,
  fulfillmentRate: influencerProfiles.fulfillmentRate,
};
function operator(actor: DbActor) {
  if (actor.role !== "admin") throw new AccessError(403);
}
function audit(
  tx: DbTx,
  actor: DbActor,
  action: string,
  targetTable: string,
  targetId: string,
  metadata: Record<string, unknown> = {},
) {
  return appendAuditLog(tx, {
    actorRole: "admin",
    actorUserId: actor.userId,
    action,
    targetTable,
    targetId,
    metadata,
  });
}
export function listPeople(actor: DbActor, query = new URLSearchParams()) {
  operator(actor);
  const search = query.get("search") ?? "",
    platform = query.get("platform") ?? "",
    category = query.get("category") ?? "";
  return withDbContext(actor, (tx) =>
    tx
      .select(personColumns)
      .from(influencerProfiles)
      .where(
        and(
          sql`handle ilike ${"%" + search + "%"}`,
          sql`(${platform}='' or primary_channel::text=${platform})`,
          sql`(${category}='' or ${category}=any(categories))`,
        ),
      )
      .orderBy(influencerProfiles.handle, influencerProfiles.id),
  );
}
export function getPerson(actor: DbActor, id: string) {
  operator(actor);
  uuid(id);
  return withDbContext(actor, async (tx) => {
    const [person] = await tx
      .select(personColumns)
      .from(influencerProfiles)
      .where(eq(influencerProfiles.id, id));
    if (!person) throw new AccessError(404);
    const recent = await tx.execute<{
      id: string;
      title: string;
      status: string;
    }>(
      sql`select c.id,c.title,a.status from seeding_assignments a join campaigns c on c.id=a.campaign_id where a.influencer_profile_id=${id} order by a.created_at desc limit 10`,
    );
    return { ...person, recentAssignments: recent.rows };
  });
}
export function savePerson(actor: DbActor, input: unknown, id?: string) {
  operator(actor);
  if (id) uuid(id);
  const {
    email,
    idempotencyKey: requestKey,
    ...fields
  } = peopleInput.parse(input);
  const values = {
    ...fields,
    fulfillmentRate: (fields.assignedCampaignsCount
      ? (100 * fields.completedCampaignsCount) / fields.assignedCampaignsCount
      : 0
    ).toFixed(2),
  };
  return withDbContext(actor, async (tx) => {
    if (!id) {
      if (!email) throw new AccessError(400);
      const [account] = await tx
        .insert(userAccounts)
        .values({
          email: email.toLowerCase(),
          role: "influencer",
          preferredLocale: "ja",
        })
        .onConflictDoNothing()
        .returning({ id: userAccounts.id });
      const [existing] = account
        ? [account]
        : await tx
            .select({ id: userAccounts.id })
            .from(userAccounts)
            .where(
              and(
                eq(userAccounts.email, email.toLowerCase()),
                eq(userAccounts.role, "influencer"),
                eq(userAccounts.isActive, true),
              ),
            );
      if (!existing) throw new AccessError(409);
      const [person] = await tx
        .insert(influencerProfiles)
        .values({ ...values, userAccountId: existing.id })
        .onConflictDoNothing()
        .returning(personColumns);
      if (!person) throw new AccessError(409);
      await audit(
        tx,
        actor,
        "profile.create",
        "influencer_profiles",
        person.id,
        { key: requestKey },
      );
      return person;
    }
    const [person] = await tx
      .update(influencerProfiles)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(influencerProfiles.id, id))
      .returning(personColumns);
    if (!person) throw new AccessError(404);
    await audit(tx, actor, "profile.update", "influencer_profiles", id);
    return person;
  });
}
export function adminCampaigns(actor: DbActor, q = new URLSearchParams()) {
  operator(actor);
  const search = q.get("search") ?? "",
    status = q.get("status") ?? "";
  return withDbContext(actor, (tx) =>
    tx
      .select()
      .from(campaigns)
      .where(
        and(
          sql`title ilike ${"%" + search + "%"}`,
          sql`(${status}='' or status::text=${status})`,
        ),
      )
      .orderBy(sql`created_at desc,id desc`),
  );
}
export function adminCampaign(actor: DbActor, id: string) {
  operator(actor);
  uuid(id);
  return withDbContext(actor, async (tx) => {
    const [campaign] = await tx
      .select()
      .from(campaigns)
      .where(eq(campaigns.id, id));
    if (!campaign) throw new AccessError(404);
    const candidates = await tx.execute<{
      id: string;
      handle: string;
      status: string;
      reason: string | null;
    }>(
      sql`select a.id,p.handle,a.status,a.brand_decision_reason as reason from seeding_assignments a join influencer_profiles p on p.id=a.influencer_profile_id where a.campaign_id=${id} order by a.display_order,p.handle`,
    );
    return { ...campaign, candidates: candidates.rows };
  });
}
export function approveDeposit(actor: DbActor, id: string, input: unknown) {
  operator(actor);
  uuid(id);
  const { idempotencyKey, memo } = keyInput.parse(input);
  return withDbContext(actor, async (tx) => {
    const [campaign] = await tx
      .select()
      .from(campaigns)
      .where(eq(campaigns.id, id))
      .for("update");
    if (!campaign) throw new AccessError(404);
    if (campaign.status !== "pending_payment") {
      const done = await tx.execute(
        sql`select 1 from audit_logs where action='deposit.approve' and target_id=${id} and metadata->>'key'=${idempotencyKey}`,
      );
      if (done.rowCount) return { campaign, alreadyApproved: true };
      throw new AccessError(409);
    }
    const [updated] = await tx
      .update(campaigns)
      .set({
        status: "recruiting",
        paymentConfirmedAt: new Date(),
        paymentConfirmedByUserId: actor.userId,
        updatedAt: new Date(),
      })
      .where(eq(campaigns.id, id))
      .returning();
    await audit(tx, actor, "deposit.approve", "campaigns", id, {
      key: idempotencyKey,
      memo,
    });
    return { campaign: updated, alreadyApproved: false };
  });
}
export function assignCandidates(actor: DbActor, id: string, input: unknown) {
  operator(actor);
  uuid(id);
  const { influencerIds, idempotencyKey } = z
    .object({
      influencerIds: z.array(z.uuid()).min(1).max(500),
      idempotencyKey: z.uuid(),
    })
    .parse(input);
  const ids = [...new Set(influencerIds)],
    params = sql`array(select jsonb_array_elements_text(${JSON.stringify(ids)}::jsonb)::uuid)`;
  return withDbContext(actor, async (tx) => {
    const [campaign] = await tx
      .select()
      .from(campaigns)
      .where(eq(campaigns.id, id))
      .for("update");
    if (!campaign) throw new AccessError(404);
    if (campaign.status !== "recruiting") throw new AccessError(409);
    const valid = await tx.execute(
      sql`select p.id from influencer_profiles p join user_accounts u on u.id=p.user_account_id where u.is_active and not p.is_blacklisted and p.id=any(${params})`,
    );
    if (valid.rowCount !== ids.length) throw new AccessError(400);
    const assigned = await tx.execute<{ influencer_profile_id: string }>(
      sql`select influencer_profile_id from seeding_assignments where campaign_id=${id} and status not in ('rejected','cancelled')`,
    );
    const active = new Set(assigned.rows.map((v) => v.influencer_profile_id));
    const fresh = ids.filter((i) => !active.has(i));
    if (active.size + fresh.length > 500) throw new AccessError(400);
    if (fresh.length) {
      await tx.execute(
        sql`insert into seeding_assignments(campaign_id,tenant_id,influencer_profile_id,display_order) select ${id},${campaign.tenantId},v::uuid,${active.size}::int+n from jsonb_array_elements_text(${JSON.stringify(fresh)}::jsonb) with ordinality as items(v,n)`,
      );
      await audit(tx, actor, "candidates.assign", "campaigns", id, {
        key: idempotencyKey,
        count: fresh.length,
      });
    }
    return {
      assignedCount: fresh.length,
      skippedCount: ids.length - fresh.length,
      totalAssignedCount: active.size + fresh.length,
    };
  });
}
