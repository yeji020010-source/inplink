import { bootstrapInitialAdmin } from "../src/modules/auth-access/bootstrap";
import {
  consumeToken,
  invitationValid,
  issueInvitationToken,
  logout,
  readSession,
  requestVerification,
} from "../src/modules/auth-access/service";
import { closeDatabase } from "../src/db/index";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { mkdtemp, readFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";
import EmbeddedPostgres from "embedded-postgres";
import { sql } from "drizzle-orm";
import type { Client } from "pg";
import { fixtureId as id, seedLocal } from "../src/db/seed";
import { withDbContext } from "../src/db/context";
import { encryptPii, decryptPii } from "../src/modules/pii-vault/crypto";
import {
  assertValidCampaignTransition,
  assertValidAssignmentTransition,
} from "../src/modules/campaign-workflow/state-machine";
vi.mock("server-only", () => ({}));

let postgres: EmbeddedPostgres;
let owner: Client;
beforeAll(async () => {
  const listener = createServer();
  await new Promise<void>((resolve) =>
    listener.listen(0, "127.0.0.1", resolve),
  );
  const address = listener.address();
  if (!address || typeof address === "string")
    throw new Error("Missing test port");
  const port = address.port;
  await new Promise<void>((resolve) => listener.close(() => resolve()));
  const password = randomBytes(24).toString("hex");
  postgres = new EmbeddedPostgres({
    databaseDir: await mkdtemp(join(tmpdir(), "pickly-")),
    port,
    password,
    user: "postgres",
    persistent: false,
    onLog: () => {},
    onError: () => {},
  });
  await postgres.initialise();
  await postgres.start();
  await postgres.createDatabase("pickly_test");
  owner = postgres.getPgClient("pickly_test", "127.0.0.1");
  await owner.connect();
  const migration = await readFile("drizzle/0000_foundation.sql", "utf8");
  await owner.query(migration);
  await owner.query(await readFile("drizzle/0001_authentication.sql", "utf8"));
  await owner.query(
    await readFile("drizzle/0002_brand_campaign_requests.sql", "utf8"),
  );
  await owner.query(await readFile("drizzle/0003_applications.sql", "utf8"));
  await owner.query(
    await readFile("drizzle/0004_candidate_decisions.sql", "utf8"),
  );
  await owner.query(await readFile("drizzle/0005_fulfillment.sql", "utf8"));
  await owner.query(await readFile("drizzle/0006_submissions.sql", "utf8"));
  await bootstrapInitialAdmin(owner, "owner@example.invalid");
  await expect(
    bootstrapInitialAdmin(owner, "second@example.invalid"),
  ).rejects.toThrow();
  await owner.query(
    `create role pickly_test_app login noinherit password '${password}'; grant pickly_auth,pickly_admin,pickly_influencer,pickly_brand to pickly_test_app`,
  );
  vi.stubEnv(
    "DATABASE_URL",
    `postgres://pickly_test_app:${password}@127.0.0.1:${port}/pickly_test`,
  );
  vi.stubEnv("PII_ENCRYPTION_KEY", randomBytes(32).toString("hex"));
  vi.stubEnv("AUTH_SECRET", randomBytes(32).toString("hex"));
  await seedLocal(owner);
  await seedLocal(owner);
}, 60_000);
afterAll(async () => {
  await closeDatabase();
  if (owner) await owner.end();
  if (postgres) await postgres.stop();
  vi.unstubAllEnvs();
});

const brand = { userId: id(2, 1), tenantId: id(1, 1), role: "brand" as const };
const creator = {
  userId: id(4, 1),
  tenantId: null,
  role: "influencer" as const,
};
const admin = { userId: id(3, 1), tenantId: null, role: "admin" as const };
test("tenant isolation, ownership and role checks", async () => {
  const own = await withDbContext(brand, (tx) =>
    tx.execute(sql`select tenant_id from campaigns`),
  );
  expect(own.rows).toEqual([{ tenant_id: id(1, 1) }]);
  const foreign = await withDbContext(brand, (tx) =>
    tx.execute(
      sql`select id from seeding_assignments where tenant_id=${id(1, 2)}`,
    ),
  );
  expect(foreign.rows).toEqual([]);
  const edited = await withDbContext(brand, (tx) =>
    tx.execute(sql`update campaigns set title='other' where id=${id(6, 2)}`),
  );
  expect(edited.rowCount).toBe(0);
  await expect(
    withDbContext({ ...brand, tenantId: id(1, 2) }, async () => true),
  ).rejects.toThrow();
  await expect(
    withDbContext(brand, (tx) =>
      tx.execute(sql`select * from influencer_pii_vault`),
    ),
  ).rejects.toThrow();
  const ownPii = await withDbContext(creator, (tx) =>
    tx.execute(sql`select address_enc from influencer_pii_vault`),
  );
  expect(ownPii.rows).toHaveLength(1);
  expect(decryptPii(String(ownPii.rows[0].address_enc))).toBe("Test address");
});
test("shipping read requires permission and appends an immutable audit record", async () => {
  const read = sql`select address_enc from pickly_private.shipping_read(${id(5, 1)})`;
  await expect(
    withDbContext(admin, (tx) => tx.execute(read)),
  ).rejects.toThrow();
  const shipping = { ...admin, userId: id(3, 2) };
  await expect(
    withDbContext(shipping, (tx) =>
      tx.execute(sql`select * from influencer_pii_vault`),
    ),
  ).rejects.toThrow();
  const result = await withDbContext(shipping, (tx) => tx.execute(read));
  expect(decryptPii(String(result.rows[0].address_enc))).toBe("Test address");
  expect(
    (
      await owner.query(
        "select id from audit_logs where action='shipping.read'",
      )
    ).rowCount,
  ).toBe(1);
  for (const statement of [
    sql`update audit_logs set action='changed'`,
    sql`delete from audit_logs`,
  ]) {
    await expect(
      withDbContext(admin, (tx) => tx.execute(statement)),
    ).rejects.toThrow();
  }
});
test("cipher authenticity and workflow transitions", () => {
  const encrypted = encryptPii("Test address");
  expect(encrypted).not.toContain("Test address");
  expect(() => decryptPii(encrypted + "A")).toThrow();
  const original = process.env.PII_ENCRYPTION_KEY;
  try {
    process.env.PII_ENCRYPTION_KEY = randomBytes(32).toString("hex");
    expect(() => decryptPii(encrypted)).toThrow();
  } finally {
    process.env.PII_ENCRYPTION_KEY = original;
  }
  expect(() =>
    assertValidCampaignTransition("pending_payment", "completed"),
  ).toThrow();
  expect(() =>
    assertValidAssignmentTransition("proposed", "uploaded"),
  ).toThrow();
  assertValidCampaignTransition("pending_payment", "recruiting");
  assertValidAssignmentTransition("proposed", "approved");
});

test("invite replacement, concurrent acceptance, verified sessions and revocation", async () => {
  const first = await issueInvitationToken(admin, brand.userId);
  const current = await issueInvitationToken(admin, brand.userId);
  expect(await invitationValid(first.token)).toBe(false);
  expect(await invitationValid(current.token)).toBe(true);
  const uses = await Promise.allSettled([
    consumeToken(current.token, "invite"),
    consumeToken(current.token, "invite"),
  ]);
  expect(uses.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  const success = uses.find((r) => r.status === "fulfilled");
  if (!success || success.status !== "fulfilled") throw new Error("No session");
  expect(await readSession(success.value.cookie)).toMatchObject(brand);
  await logout(success.value.cookie);
  expect(await readSession(success.value.cookie)).toBeNull();
  let proof = "";
  await requestVerification("creator1@example.invalid", async (_, token) => {
    proof = token;
  });
  expect(await readSession(proof)).toBeNull();
  expect((await consumeToken(proof, "verification")).user).toMatchObject(
    creator,
  );
  await expect(consumeToken(proof, "verification")).rejects.toThrow();
  const expired = await issueInvitationToken(admin, brand.userId);
  await owner.query(
    "update invitation_tokens set expires_at=now() where used_at is null",
  );
  await expect(consumeToken(expired.token, "invite")).rejects.toThrow();
});

test("brand profile and campaign creation are tenant-bound, audited and idempotent", async () => {
  const { createBrandCampaign, getBrandProfile, upsertBrandProfile } =
    await import("../src/modules/campaign-workflow/brand");
  const { randomUUID } = await import("node:crypto");
  await upsertBrandProfile(brand, {
    brandName: "테스트 브랜드",
    industryCategory: "cosmetics",
    contactName: "담당자",
    contactPhone: "010-0000-0000",
    productSummary: "샘플",
  });
  expect((await getBrandProfile(brand))?.brandName).toBe("테스트 브랜드");
  const data = {
    idempotencyKey: randomUUID(),
    title: "Sample",
    campaignType: "product_shipping",
    targetCount: 50,
    channels: ["instagram"],
    brandToneDescription: "Plain",
    guidelines: "Include disclosure",
    hashtags: ["#PR"],
    desiredStartDate: "2099-01-01",
    desiredEndDate: "2099-01-31",
    prDisclosureAgreed: true,
    prPolicyVersion: "v1",
  };
  expect(() =>
    createBrandCampaign(brand, { ...data, prDisclosureAgreed: false }),
  ).toThrow();
  const results = await Promise.all([
    createBrandCampaign(brand, data),
    createBrandCampaign(brand, data),
  ]);
  expect(results.map((r) => r.created).sort()).toEqual([false, true]);
  expect(results[0].campaign.id).toEqual(results[1].campaign.id);
  expect(results[0].campaign.status).toBe("pending_payment");
  expect(
    (
      await owner.query(
        "select id from audit_logs where action='campaign.create'",
      )
    ).rowCount,
  ).toBe(1);
});

test("deposit approval is atomic and candidate assignments are bounded and deduplicated", async () => {
  const { approveDeposit, assignCandidates, savePerson } =
    await import("../src/modules/influencer-pool/admin");
  const { randomUUID } = await import("node:crypto");
  const {
    rows: [{ id: campaignId }],
  } = await owner.query(
    "select id from campaigns where status='pending_payment' limit 1",
  );
  const key = { idempotencyKey: randomUUID() };
  const results = await Promise.all([
    approveDeposit(admin, campaignId, key),
    approveDeposit(admin, campaignId, key),
  ]);
  expect(results.map((r) => r.alreadyApproved).sort()).toEqual([false, true]);
  await expect(
    approveDeposit(admin, campaignId, { idempotencyKey: randomUUID() }),
  ).rejects.toThrow();
  const input = { ...key, influencerIds: [id(5, 1)] };
  expect((await assignCandidates(admin, campaignId, input)).assignedCount).toBe(
    1,
  );
  expect((await assignCandidates(admin, campaignId, input)).skippedCount).toBe(
    1,
  );
  expect(() =>
    assignCandidates(admin, campaignId, {
      ...key,
      influencerIds: Array(501).fill(id(5, 1)),
    }),
  ).toThrow();
  expect(() =>
    savePerson(admin, {
      handle: "Test",
      primaryChannel: "instagram",
      channelUrl: "https://example.invalid",
      followerCount: 1,
      assignedCampaignsCount: 1,
      completedCampaignsCount: 1,
      noShowCount: 1,
    }),
  ).toThrow();
});

test("shipping consent, encrypted self-service and duplicate applications", async () => {
  const { applyForCampaign, writeAddress, applicants, ownProfile } =
    await import("../src/modules/influencer-pool/applications");
  const { randomUUID } = await import("node:crypto");
  await owner.query(
    "delete from influencer_pii_vault where influencer_profile_id=$1",
    [id(5, 1)],
  );
  const input = { idempotencyKey: randomUUID(), message: "応募します" };
  await expect(
    applyForCampaign(creator, id(6, 1), input),
  ).rejects.toMatchObject({ code: "ADDRESS_REQUIRED" });
  await writeAddress(creator, {
    fullName: "試験",
    phoneNumber: "09012345678",
    postalCode: "123-4567",
    prefecture: "東京",
    addressLine1: "サンプル住所",
    piiConsentAgreed: true,
  });
  expect((await ownProfile(creator)).shippingPii?.fullName).toBe("試験");
  const pair = await Promise.all([
    applyForCampaign(creator, id(6, 1), input),
    applyForCampaign(creator, id(6, 1), input),
  ]);
  expect(pair.map((r) => r.idempotentReplay).sort()).toEqual([false, true]);
  await expect(
    applyForCampaign(creator, id(6, 1), {
      ...input,
      idempotencyKey: randomUUID(),
    }),
  ).rejects.toMatchObject({ code: "ALREADY_APPLIED" });
  const review = await applicants(admin, id(6, 1));
  expect(review[0].hasShippingAddress).toBe(true);
  expect(JSON.stringify(review)).not.toContain("サンプル住所");
});

test("trust boundaries, fallback recommendation and one-time brand decision", async () => {
  const { generateRecommendations, candidates, computeTrustBadge, decide } =
    await import("../src/modules/ai-matching/recommendations");
  expect(
    computeTrustBadge({ total: 0, completed: 0, noShows: 0 }).rate,
  ).toBeNull();
  expect(computeTrustBadge({ total: 20, completed: 17, noShows: 0 }).tier).toBe(
    "high_trust",
  );
  expect(computeTrustBadge({ total: 20, completed: 17, noShows: 1 }).tier).toBe(
    "caution",
  );
  const result = await generateRecommendations(admin, id(6, 1), {
    forceRefresh: true,
  });
  expect(result.fallbackCount).toBeGreaterThan(0);
  const list = await candidates(brand, id(6, 1));
  expect(list.candidates[0].summaryKo).toMatch(/[가-힣]/);
  const input = {
    decision: "approve",
    idempotencyKey: (await import("node:crypto")).randomUUID(),
  };
  const a = list.candidates[0].id;
  expect((await decide(brand, id(6, 1), a, input)).idempotentReplay).toBe(
    false,
  );
  expect((await decide(brand, id(6, 1), a, input)).idempotentReplay).toBe(true);
});

test("brand note, acknowledgment, fulfillment and audited shipping read", async () => {
  const { writeNote, acknowledge, setStage, shipping } =
    await import("../src/modules/campaign-workflow/progress");
  const { randomUUID } = await import("node:crypto");
  const {
    rows: [a],
  } = await owner.query(
    "select id,campaign_id from seeding_assignments where status='approved' and tenant_id=$1 limit 1",
    [brand.tenantId],
  );
  const v = { idempotencyKey: randomUUID(), trackingNumber: "TEST-123" };
  expect(
    (await writeNote(brand, a.campaign_id, a.id, v)).idempotentReplay,
  ).toBe(false);
  expect(
    (await writeNote(brand, a.campaign_id, a.id, v)).idempotentReplay,
  ).toBe(true);
  expect(
    (
      await owner.query(
        "select has_unread_brand_update from campaigns where id=$1",
        [a.campaign_id],
      )
    ).rows[0].has_unread_brand_update,
  ).toBe(true);
  await acknowledge(admin, a.campaign_id, { idempotencyKey: randomUUID() });
  expect(
    (
      await owner.query(
        "select has_unread_brand_update from campaigns where id=$1",
        [a.campaign_id],
      )
    ).rows[0].has_unread_brand_update,
  ).toBe(false);
  await setStage(admin, a.campaign_id, a.id, {
    idempotencyKey: randomUUID(),
    targetStatus: "fulfilled",
  });
  const result = await shipping(
    { ...admin, userId: id(3, 2), hasShippingAccess: true },
    new URLSearchParams(),
  );
  expect(result.items.some((i) => i.pii?.name)).toBe(true);
});

test("receipt, revision, resubmission, approval and daily metrics complete one assignment", async () => {
  const { receipt, submitPost, review, metrics } =
    await import("../src/modules/campaign-workflow/submissions");
  const { randomUUID } = await import("node:crypto");
  const key = () => ({ idempotencyKey: randomUUID() });
  const assignment = id(7, 1),
    campaign = id(6, 2);
  await owner.query(
    "update seeding_assignments set status='approved' where id=$1",
    [assignment],
  );
  await owner.query(
    "update content_submissions set pr_review_status='revision_requested' where seeding_assignment_id=$1",
    [assignment],
  );
  await receipt(creator, assignment, key());
  const input = { ...key(), postUrl: "https://example.invalid/review" };
  const first = await submitPost(creator, assignment, input);
  expect((await submitPost(creator, assignment, input)).idempotentReplay).toBe(
    true,
  );
  await review(admin, campaign, String(first.submission.id), {
    ...key(),
    decision: "revision_requested",
    reviewNote: "#PR 누락",
  });
  const next = await submitPost(creator, assignment, { ...input, ...key() });
  const post = String(next.submission.id);
  await review(admin, campaign, post, { ...key(), decision: "approved" });
  expect(
    (
      await owner.query("select status from seeding_assignments where id=$1", [
        assignment,
      ])
    ).rows[0].status,
  ).toBe("uploaded");
  const v = {
    ...key(),
    items: [
      {
        contentSubmissionId: post,
        metricDate: "2026-01-01",
        viewCount: 100,
        reachCount: 80,
        saveCount: 5,
        commentCount: 3,
      },
    ],
  };
  await metrics(admin, campaign, v);
  await metrics(admin, campaign, v);
  expect(
    (
      await owner.query(
        "select views_count from daily_metric_snapshots where content_submission_id=$1",
        [post],
      )
    ).rows,
  ).toEqual([{ views_count: 100 }]);
});

test("latest metrics, Seoul calendar boundary, safe report cells and tenant isolation", async () => {
  const { report, reportCsv, csvCell, seoulDay } =
    await import("../src/modules/reporting-analytics/report");
  const orgB = { ...brand, userId: id(2, 2), tenantId: id(1, 2) };
  const data = await report(orgB, id(6, 2));
  expect(data.totals.reach).toBe(80);
  expect(data.totals.views).toBe(100);
  expect(reportCsv(data).charCodeAt(0)).toBe(0xfeff);
  expect(reportCsv(data)).not.toContain("試験");
  expect(csvCell("=SUM(1,2)")).toBe('"\'=SUM(1,2)"');
  expect(csvCell('A"B')).toBe('"A""B"');
  expect(seoulDay(new Date("2026-01-01T14:59:59Z"))).toBe("2026-01-01");
  expect(seoulDay(new Date("2026-01-01T15:00:00Z"))).toBe("2026-01-02");
  await expect(report(brand, id(6, 2))).rejects.toMatchObject({ status: 404 });
});
