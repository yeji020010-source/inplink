import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

test("environment template contains only empty configuration values", () => {
  const template = readFileSync(
    new URL("../.env.example", import.meta.url),
    "utf8",
  );
  const entries = template
    .trim()
    .split(/\r?\n/)
    .filter((line) => line && !line.startsWith("#"));
  expect(entries).toContain("DATABASE_URL=");
  for (const entry of entries) expect(entry).toMatch(/^[A-Z][A-Z0-9_]*=$/);
});
