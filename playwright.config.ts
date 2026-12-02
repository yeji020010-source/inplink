import { defineConfig } from "@playwright/test";

const production = process.env.E2E_PRODUCTION === "1";
const port = production ? 3170 : 3000;
const baseURL = `http://127.0.0.1:${port}`;
export default defineConfig({
  testDir: "./e2e",
  use: { baseURL },
  webServer: {
    command: `pnpm run ${production ? "start" : "dev"} --hostname 127.0.0.1 --port ${port}`,
    env: { E2E_OWNER_URL: "" },
    url: `${baseURL}/ko`,
    reuseExistingServer: false,
  },
});
