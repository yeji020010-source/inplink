import { signIn } from "./session";
import { test, expect } from "@playwright/test";
import { screens } from "../src/components/routes";
import ko from "../src/messages/ko.json";
import ja from "../src/messages/ja.json";

for (const width of [320, 1280]) {
  test(`routes, layout and touch targets at ${width}px`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width, height: width === 320 ? 568 : 800 });
    for (const [key, route] of Object.entries(screens)) {
      const role = route.split("/")[1];
      await signIn(page, role);
      const portal = ["influencer", "brand", "admin"].includes(role);
      const locales = portal
        ? [role === "influencer" ? "ja" : "ko"]
        : ["ko", "ja"];
      for (const locale of locales) {
        const response = await page.goto(
          `/${locale}${route.replace("[campaignId]", "00000000-0000-4000-8000-000000000601").replace("[influencerId]", "00000000-0000-4000-8000-000000000501").replace("[assignmentId]", "00000000-0000-4000-8000-000000000701").replace("[token]", "sample")}`,
        );
        expect(response?.ok()).toBe(true);
        const messages = locale === "ja" ? ja : ko;
        await expect(
          page.locator(`[data-shell="${portal ? role : "public"}"] h1`),
        ).toHaveText(messages.nav[key as keyof typeof messages.nav]);
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width);
        for (const rect of await page
          .locator("a:visible, button:visible")
          .evaluateAll((nodes) =>
            nodes.map((node) => {
              const { width, height } = node.getBoundingClientRect();
              return { width, height };
            }),
          )) {
          expect(rect.width).toBeGreaterThanOrEqual(44);
          expect(rect.height).toBeGreaterThanOrEqual(44);
        }
      }
    }
  });
}

test("keyboard skip link, drawer navigation and Japanese bottom tabs", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  for (const [start, name, end] of [
    ["/ko/brand/dashboard", "새 캠페인 의뢰", "/ko/brand/campaigns/new"],
    ["/ko/admin/campaigns", "배송지 전용 조회", "/ko/admin/shipping"],
  ]) {
    await signIn(page, start.split("/")[2]);
    await page.goto(start);
    await expect(page.locator("main h1")).toBeVisible();
    await page.keyboard.press("Tab");
    const skip = page.getByText("본문으로 이동");
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
    expect(await skip.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe(
      "solid",
    );
    await page.keyboard.press("Enter");
    await expect(page.locator("#content")).toBeFocused();
    await page.getByRole("button", { name: "메뉴 열기" }).press("Enter");
    const drawer = page.getByRole("dialog");
    await expect(drawer).toBeVisible();
    await drawer.getByRole("link", { name }).press("Enter");
    await expect(page).toHaveURL(new RegExp(end + "$"));
    await expect(drawer).toHaveCount(0);
  }
  await signIn(page, "influencer");
  await page.goto("/ja/influencer/campaigns");
  await page.getByRole("link", { name: "担当案件" }).click();
  await expect(page).toHaveURL(/\/ja\/influencer\/assignments$/);
});

test("localized missing page offers a working return link", async ({
  page,
}) => {
  for (const [locale, messages] of [
    ["ko", ko],
    ["ja", ja],
  ] as const) {
    await page.goto(`/${locale}/missing/screen`);
    await expect(page.getByRole("heading")).toHaveText(messages.errors.missing);
    await page
      .getByRole("link", { name: messages.common.home, exact: true })
      .click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      messages.nav.home,
    );
  }
});

test("desktop menus and public language switch navigate to the selected screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const [start, target, path] of [
    ["/ko/brand/dashboard", "브랜드 프로필", "/ko/brand/profile"],
    ["/ko/admin/shipping", "캠페인 관리", "/ko/admin/campaigns"],
    ["/ja/influencer/profile", "募集案件", "/ja/influencer/campaigns"],
    ["/ko/login", "日本語", "/ja/login"],
  ]) {
    await signIn(page, start.split("/")[2]);
    await page.goto(start);
    await page.getByRole("link", { name: target, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(path + "$"));
  }
});

test("existing landing, prototype and team preview keep their original URLs", async ({
  page,
}) => {
  for (const path of ["/", "/app", "/preview", "/preview/creators"]) {
    const response = await page.goto(path);
    expect(response?.ok()).toBe(true);
    await expect(page).toHaveURL(
      new URL(
        path,
        "http://127.0.0.1:" +
          (process.env.E2E_PRODUCTION === "1" ? "3170" : "3000"),
      ).href,
    );
    await expect(page.locator("body")).not.toBeEmpty();
  }
});

test("brand invite establishes a role-bound session and is single use", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await signIn(page, "admin");
  const origin =
    "http://127.0.0.1:" + (process.env.E2E_PRODUCTION === "1" ? 3170 : 3000);
  const response = await page.request.post(origin + "/api/admin/invitations", {
    headers: { Origin: origin },
    data: { userAccountId: "00000000-0000-4000-8000-000000000201" },
  });
  expect(response.status()).toBe(200);
  const { inviteUrl } = await response.json();
  await page.context().clearCookies();
  await page.goto("/ko/admin/campaigns");
  await expect(page).toHaveURL(/\/ko\/login$/);
  await page.goto(inviteUrl);
  await page.getByRole("button", { name: "계정 연결 및 시작하기" }).click();
  await expect(page).toHaveURL(/\/ko\/brand\/dashboard$/);
  await page.reload();
  await expect(page.locator('[data-shell="brand"]')).toBeVisible();
  await page.goto("/ko/admin/shipping");
  await expect(page).toHaveURL(/\/ko\/brand\/dashboard$/);
  await page.goto(inviteUrl);
  await expect(
    page.getByRole("alert").filter({ hasText: "만료" }),
  ).toBeVisible();
});

test("brand can save its profile and submit a campaign only after disclosure consent", async ({
  page,
}) => {
  await signIn(page, "brand");
  await page.goto("/ko/brand/profile");
  await page.getByLabel("연락처").fill("010-0000-0000");
  await page.getByLabel("대표 상품·서비스 소개").fill("신규 샘플");
  await page.getByRole("button", { name: "프로필 저장" }).click();
  await expect(page.getByText("브랜드 프로필을 저장했습니다.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("대표 상품·서비스 소개")).toHaveValue(
    "신규 샘플",
  );
  await page.goto("/ko/brand/campaigns/new");
  for (const [label, value] of [
    ["캠페인명", "신규 테스트 캠페인"],
    ["브랜드 톤앤매너", "차분한 톤"],
    ["가이드라인", "제품 사용 경험"],
    ["희망 시작일", "2099-01-01"],
    ["희망 종료일", "2099-02-01"],
  ])
    await page.getByLabel(label, { exact: true }).fill(value);
  await page.getByRole("button", { name: "캠페인 의뢰 제출" }).click();
  await expect(
    page.getByText(
      "일본 스텔스 마케팅 규제 준수를 위해 #PR 표기 의무 동의가 필요합니다.",
    ),
  ).toBeVisible();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "캠페인 의뢰 제출" }).click();
  await expect(page.getByText("신규 테스트 캠페인")).toBeVisible();
  await expect(page.getByText("입금 대기", { exact: true })).toBeVisible();
});

test("a brand downloads its campaign CSV and sees a print-only report", async ({
  page,
}) => {
  await signIn(page, "brand");
  await page.goto("/ko/brand/campaigns/00000000-0000-4000-8000-000000000601");
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "CSV 다운로드" }).click();
  expect((await pending).suggestedFilename()).toMatch(/\.csv$/);
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".report-panel")).toBeVisible();
  await expect(page.locator("aside")).toBeHidden();
});

test("a seeded brand, creator and operator complete a new campaign through reporting", async ({
  page,
}) => {
  test.setTimeout(90000);
  const origin =
    "http://127.0.0.1:" + (process.env.E2E_PRODUCTION === "1" ? 3170 : 3000);
  const headers = { Origin: origin };
  const post = async (path: string, data: Record<string, unknown>) => {
    const response = await page.request.post(origin + path, {
      headers,
      data: { idempotencyKey: crypto.randomUUID(), ...data },
    });
    expect(response.ok(), path + " HTTP " + response.status()).toBe(true);
    return response.json();
  };
  await signIn(page, "brand");
  const { campaign } = await post("/api/brand/campaigns", {
    title: "통합 검사",
    campaignType: "product_shipping",
    targetCount: 50,
    channels: ["instagram"],
    brandToneDescription: "기본",
    guidelines: "#PR",
    hashtags: ["#PR"],
    desiredStartDate: "2099-02-01",
    desiredEndDate: "2099-02-28",
    prDisclosureAgreed: true,
    prPolicyVersion: "v1",
  });
  const admin = "/api/admin/campaigns/" + campaign.id,
    brand = "/api/brand/campaigns/" + campaign.id;
  await signIn(page, "admin");
  await post(admin + "/approve-deposit", {});
  await signIn(page, "influencer");
  await page.goto("/ja/influencer/campaigns/" + campaign.id);
  await page.getByRole("button", { name: "この案件に応募" }).click();
  await expect(page.getByText("応募済みです。")).toBeVisible();
  await signIn(page, "admin");
  await page.goto("/ko/admin/campaigns/" + campaign.id);
  await expect(page.getByText(/demo1.*배송지 등록/)).toBeVisible();
  await post(admin + "/assignments", {
    influencerIds: ["00000000-0000-4000-8000-000000000501"],
  });
  await signIn(page, "brand");
  const list = await (
    await page.request.get(origin + brand + "/candidates")
  ).json();
  const candidate = list.candidates[0].id;
  await post(brand + "/candidates/" + candidate + "/decision", {
    decision: "approve",
  });
  await post(brand + "/assignments/" + candidate + "/notes", {
    trackingNumber: "LOCAL-001",
    deliveryMemo: "발송",
  });
  await signIn(page, "admin");
  await post(admin + "/notes/acknowledge", {});
  const stage = await page.request.patch(
    origin + admin + "/assignments/" + candidate + "/status",
    {
      headers,
      data: { idempotencyKey: crypto.randomUUID(), targetStatus: "fulfilled" },
    },
  );
  expect(stage.ok()).toBe(true);
  await signIn(page, "influencer");
  const assignment = "/api/influencer/assignments/" + candidate;
  await post(assignment + "/receipt", {});
  const published = await post(assignment + "/submissions", {
    postUrl: "https://example.invalid/p/demo",
  });
  await signIn(page, "admin");
  await post(admin + "/submissions/" + published.submission.id + "/review", {
    decision: "approved",
    metrics: {
      metricDate: "2026-01-01",
      reachCount: 19,
      viewCount: 22,
      saveCount: 3,
      commentCount: 2,
    },
  });
  await signIn(page, "brand");
  await page.goto("/ko/brand/dashboard?campaignId=" + campaign.id);
  await expect(
    page
      .locator(".metric-grid .card")
      .filter({ hasText: "누적 도달" })
      .locator("strong"),
  ).toHaveText("19");
  const report = await (
    await page.request.get(origin + brand + "/report")
  ).json();
  expect(report.report.rows[0]).toMatchObject({
    handle: "demo1",
    stage: "uploaded",
    views: 22,
  });
  expect(JSON.stringify(report)).not.toContain("Test address");
});

test("release endpoints set security headers and protect scheduled aggregation", async ({ request }) => {
  const health = await request.get("/api/health");
  expect(health.status()).toBe(503);
  expect(await health.json()).toMatchObject({ status: "degraded", db: true });
  expect(health.headers()["cache-control"]).toBe("no-store");
  expect(health.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(health.headers()["strict-transport-security"]).toContain("max-age=");
  expect(health.headers()["x-content-type-options"]).toBe("nosniff");
  expect(health.headers()["x-frame-options"]).toBe("DENY");
  expect(health.headers()["referrer-policy"]).toBe("strict-origin-when-cross-origin");

  const url = "/api/cron/daily-metrics";
  expect((await request.get(url)).status()).toBe(401);
  const headers = { Authorization: "Bearer " + process.env.CRON_SECRET };
  const { Client } = await import("pg");
  const db = new Client({ connectionString: process.env.E2E_OWNER_URL });
  await db.connect();
  try {
    await db.query("update daily_metric_snapshots set snapshot_date=(now() at time zone 'Asia/Seoul')::date-1 where id in (select id from daily_metric_snapshots where reach_count=0)");
    expect((await request.get(url, { headers })).status()).toBe(200);
    const first = await db.query("select tenant_id, totals from pickly_private.daily_rollups order by tenant_id");
    expect(first.rows).toHaveLength(2);
    expect((await request.get(url, { headers })).status()).toBe(200);
    expect((await db.query("select tenant_id, totals from pickly_private.daily_rollups order by tenant_id")).rows).toEqual(first.rows);
  } finally {
    await db.end();
  }
});
