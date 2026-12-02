import { Client } from "pg";
import { bootstrapInitialAdmin } from "../src/modules/auth-access/bootstrap";

async function main() {
  if (!process.env.DATABASE_URL || !process.env.INITIAL_ADMIN_EMAIL)
    throw new Error("Database and initial admin email required");
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await bootstrapInitialAdmin(client, process.env.INITIAL_ADMIN_EMAIL);
  } finally {
    await client.end();
  }
}
main().catch(() => {
  console.error("Administrator provisioning failed.");
  process.exitCode = 1;
});
