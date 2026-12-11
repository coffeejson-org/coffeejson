import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { registriesBody } from "../src/pages/registries";
import { newestGearChanges } from "../tools/gen.mjs";

const changelog = readFileSync(
  new URL("../../../registries/CHANGELOG.md", import.meta.url),
  "utf8",
);

test("the first paragraph says the data is open, under CC0, and lists grinders", () => {
  const body = registriesBody();
  const beforeTable = body.slice(0, body.indexOf("<table"));
  const firstParagraph = beforeTable.slice(beforeTable.indexOf("<p>"));
  expect(firstParagraph).toContain("CC0");
  expect(firstParagraph).toContain("grinders");
});

test("the page shows the newest changelog section and links the whole list", () => {
  const newest = changelog.match(/^## (\d{4}-\d{2}-\d{2})$/m)?.[1];
  expect(newest).toBeDefined();
  const body = registriesBody();
  expect(body).toContain(`<code>${newest}</code>`);
  expect(body).toContain('href="/registries/CHANGELOG.md"');
});

test("the newest section stops at the next heading", () => {
  const { date, html } = newestGearChanges(
    "# T\n\n## 2030-01-02\n\n- new\n\n## 2030-01-01\n\n- old\n",
  );
  expect(date).toBe("2030-01-02");
  expect(html).toContain("new");
  expect(html).not.toContain("old");
});
