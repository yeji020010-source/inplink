import { Client } from "pg";
import { seedLocal } from "../src/db/seed";

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("Missing database connection");
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await seedLocal(client);
  } finally {
    await client.end();
  }
}
main().catch(() => {
  console.error(
    "Seeding failed. Use a disposable pickly_dev or pickly_test database on loopback.",
  );
  process.exitCode = 1;
});
