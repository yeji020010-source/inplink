import type { Page } from "@playwright/test";
import { Client } from "pg";
import { createHash, randomBytes } from "node:crypto";

export async function signIn(page: Page, role: string) {
  await page.context().clearCookies();
  if (!["brand", "admin", "influencer"].includes(role)) return;
  const url = process.env.E2E_OWNER_URL;
  if (
    !url ||
    new URL(url).hostname !== "127.0.0.1" ||
    new URL(url).pathname !== "/pickly_test"
  )
    throw new Error("Disposable browser DB required");
  const client = new Client({ connectionString: url });
  const proof = randomBytes(32).toString("base64url");
  await client.connect();
  try {
    await client.query(
      "insert into auth_verification_tokens(user_account_id,token_hash,expires_at) select id,$1,now()+interval '15 minutes' from user_accounts where email=$2",
      [
        createHash("sha256").update(proof).digest("hex"),
        { brand: "brand1", influencer: "creator1", admin: "admin2" }[role] +
          "@example.invalid",
      ],
    );
  } finally {
    await client.end();
  }
  const origin =
    "http://127.0.0.1:" + (process.env.E2E_PRODUCTION === "1" ? 3170 : 3000);
  const response = await page.request.post(origin + "/api/auth/verify", {
    headers: { Origin: origin },
    data: { token: proof },
  });
  if (!response.ok())
    throw new Error("Verification failed: " + response.status());
}
