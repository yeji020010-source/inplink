import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import ko from "../src/messages/ko.json";
import ja from "../src/messages/ja.json";

test("message keys match in both languages", () => {
  expect(Object.keys(ja).sort()).toEqual(Object.keys(ko).sort());
  for (const namespace of Object.keys(ko) as (keyof typeof ko)[]) {
    expect(Object.keys(ja[namespace]).sort()).toEqual(
      Object.keys(ko[namespace]).sort(),
    );
  }
});

test("semantic palette is available to Tailwind and meets contrast requirements", () => {
  const css = readFileSync(
    new URL("../src/app/[locale]/portal.css", import.meta.url),
    "utf8",
  );
  const colors = new Map(
    [...css.matchAll(/--([\w-]+): #(\w{6});/g)].map((m) => [m[1], m[2]]),
  );
  function luminance(key: string) {
    const rgb = colors
      .get(key)!
      .match(/../g)!
      .map((value) => parseInt(value, 16) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  }
  for (const key of colors.keys())
    expect(css).toContain(`--color-${key}: var(--${key})`);
  for (const [ink, bg] of [
    ["foreground", "background"],
    ["muted-foreground", "surface"],
    ["primary", "primary-subtle"],
    ["icon-muted", "background"],
    ["success", "success-bg"],
    ["warning", "warning-bg"],
    ["danger", "danger-bg"],
  ]) {
    expect(
      (luminance(bg) + 0.05) / (luminance(ink) + 0.05),
    ).toBeGreaterThanOrEqual(4.5);
  }
});
