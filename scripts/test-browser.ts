import EmbeddedPostgres from "embedded-postgres";
import { mkdtemp, readFile, readdir } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";
import { spawn } from "node:child_process";
import { seedLocal } from "../src/db/seed";

async function main() {
  const listener = createServer();
  await new Promise<void>((resolve) =>
    listener.listen(0, "127.0.0.1", resolve),
  );
  const address = listener.address();
  if (!address || typeof address === "string")
    throw new Error("No local test port");
  await new Promise<void>((resolve) => listener.close(() => resolve()));
  const password = randomBytes(32).toString("hex"),
    port = address.port;
  const cluster = new EmbeddedPostgres({
    databaseDir: await mkdtemp(join(tmpdir(), "pickly-browser-")),
    port,
    password,
    user: "postgres",
    persistent: false,
    onLog: () => {},
    onError: () => {},
  });
  await cluster.initialise();
  await cluster.start();
  try {
    await cluster.createDatabase("pickly_test");
    const client = cluster.getPgClient("pickly_test", "127.0.0.1");
    await client.connect();
    process.env.PII_ENCRYPTION_KEY = randomBytes(32).toString("hex");
    try {
      for (const file of (await readdir("drizzle"))
        .filter((f) => f.endsWith(".sql"))
        .sort())
        await client.query(await readFile(join("drizzle", file), "utf8"));
      await seedLocal(client);
      await client.query(
        `create role pickly_web_test login noinherit password '${password}'; grant pickly_brand,pickly_influencer,pickly_admin,pickly_auth,pickly_jobs to pickly_web_test`,
      );
    } finally {
      await client.end();
    }
    const env = {
      ...process.env,
      DATABASE_URL: `postgres://pickly_web_test:${password}@127.0.0.1:${port}/pickly_test`,
      NEXT_PUBLIC_APP_URL:
        "http://127.0.0.1:" +
        (process.env.E2E_PRODUCTION === "1" ? 3170 : 3000),
      E2E_OWNER_URL: `postgres://postgres:${password}@127.0.0.1:${port}/pickly_test`,
      CRON_SECRET: randomBytes(48).toString("hex"),
      AUTH_SECRET: randomBytes(48).toString("hex"),
    };
    process.exitCode = await new Promise<number>((resolve, reject) => {
      const child = spawn(
        "pnpm",
        ["exec", "playwright", "test", ...process.argv.slice(2)],
        { stdio: "inherit", env },
      );
      child.on("error", reject);
      child.on("exit", (code) => resolve(code ?? 1));
    });
  } finally {
    await cluster.stop();
  }
}
main().catch(() => {
  console.error("Could not run isolated browser suite");
  process.exitCode = 1;
});
