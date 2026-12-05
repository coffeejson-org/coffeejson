import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { MEDIA_TYPE } from "@coffeejson/core";
import { expect, test } from "vitest";

const src = fileURLToPath(new URL("../src", import.meta.url));
const sources = readdirSync(src, { recursive: true, encoding: "utf8" })
  .filter((f) => /\.tsx?$/.test(f))
  .map((f) => [f, readFileSync(join(src, f), "utf8")] as const);
const fileInputs = sources.flatMap(([f, text]) =>
  [...text.matchAll(/<input\b[^>]*type="file"[^>]*>/g)].map(
    ([tag]) => [f, tag] as const,
  ),
);

test("the site has file inputs to check", () => {
  expect(fileInputs.length).toBeGreaterThanOrEqual(2);
});

// A picker greys out a file its accept list does not name, so a `.coffeejson`
// file the spec says a consumer MUST accept could not be chosen at all.
test("every file input accepts both extensions and the media type", () => {
  for (const [f, tag] of fileInputs) {
    const accept = tag.match(/accept="([^"]*)"/)?.[1]?.split(",") ?? [];
    for (const want of [".json", ".coffeejson", MEDIA_TYPE])
      expect(accept, `${f}: ${tag}`).toContain(want);
  }
});
