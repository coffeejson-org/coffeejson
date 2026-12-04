import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  allIndexableUrls,
  buildSitemap,
  INDEXABLE_PATHS,
  lastCommitTimes,
  lastmodOf,
  PAGE_SOURCES,
  pageSources,
  parseGitLog,
  SITE_URL,
  sitemapLastmods,
} from "../tools/gen.mjs";

const repo = fileURLToPath(new URL("../../..", import.meta.url));

// Newest commit first, as `git log` prints it. Times are in Unix seconds.
const LOG = [
  "@1788998400", // 2026-09-10
  "recipes/b.json",
  "",
  "@1788220800", // 2026-09-01
  "recipes/a.json",
  "recipes-archive/a.json",
  "",
  "@1787011200", // 2026-08-18
  "recipes/a.json",
  "apps/site/src/pages/showcase.ts",
].join("\n");

describe("a page's lastmod", () => {
  const times = parseGitLog(LOG);

  it("is the newest commit to any of its sources", () => {
    expect(lastmodOf(["recipes/a.json"], times)).toBe("2026-09-01");
    expect(lastmodOf(["recipes/a.json", "recipes/b.json"], times)).toBe(
      "2026-09-10",
    );
  });

  it("reads a directory as everything under it, and nothing beside it", () => {
    expect(lastmodOf(["recipes"], times)).toBe("2026-09-10");
    expect(lastmodOf(["recipes-archive"], times)).toBe("2026-09-01");
    expect(lastmodOf(["recipe"], times)).toBeUndefined();
  });

  it("is absent when history has no date for its sources", () => {
    expect(lastmodOf(["registries/gear.json"], times)).toBeUndefined();
  });
});

describe("a corpus document's date", () => {
  // Newest first. `c3` restates the format version, `c2` changes a source link
  // the page prints, and `c1` adds the file in the root commit.
  const doc = (version: string, url: string) =>
    JSON.stringify({
      coffeejson: version,
      recipes: [
        {
          title: "Bloom and pour",
          method: "pour_over",
          coffee: { value: 15, unit: "gram" },
          author: { name: "A" },
          based_on: url,
        },
      ],
    });
  const files = new Map([
    ["c3:recipes/a.json", doc("1.2", "https://b.test/")],
    ["c3^:recipes/a.json", doc("1.1", "https://b.test/")],
    ["c2:recipes/a.json", doc("1.1", "https://b.test/")],
    ["c2^:recipes/a.json", doc("1.1", "https://a.test/")],
    ["c1:recipes/a.json", doc("1.1", "https://a.test/")],
  ]);
  const read = (revs: string[]) =>
    new Map(revs.map((r) => [r, files.get(r) ?? null]));
  const log = [
    "@1788998400 c3", // 2026-09-10
    "recipes/a.json",
    "recipes/catalog.json",
    "",
    "@1788220800 c2", // 2026-09-01
    "recipes/a.json",
    "",
    "@1787011200 c1", // 2026-08-18
    "recipes/a.json",
  ].join("\n");
  const times = parseGitLog(log, read);

  it("skips a commit that leaves what its pages render unchanged", () => {
    expect(lastmodOf(["recipes/a.json"], times)).toBe("2026-09-01");
  });

  it("is the newest commit to any other path, as before", () => {
    expect(lastmodOf(["recipes/catalog.json"], times)).toBe("2026-09-10");
  });

  it("is the commit that added the document when nothing since changed it", () => {
    const added = parseGitLog(
      [
        "@1788998400 c3",
        "recipes/a.json",
        "",
        "@1787011200 c1",
        "recipes/a.json",
      ].join("\n"),
      (revs) =>
        new Map(
          revs.map((r) => [
            r,
            r === "c1^:recipes/a.json" ? null : doc("1.1", "https://a.test/"),
          ]),
        ),
    );
    expect(lastmodOf(["recipes/a.json"], added)).toBe("2026-08-18");
  });
});

describe("the sitemap's lastmod", () => {
  afterEach(() => vi.useRealTimers());

  it("is written per URL, and omitted where there is no date", () => {
    const xml = buildSitemap(
      ["https://x.test/a/", "https://x.test/b/"],
      new Map([["https://x.test/a/", "2026-09-01"]]),
    );
    expect(xml).toContain(
      "<url><loc>https://x.test/a/</loc><lastmod>2026-09-01</lastmod></url>",
    );
    expect(xml).toContain("<url><loc>https://x.test/b/</loc></url>");
  });

  it("is never the build time", () => {
    // The clock moves, but the dates do not: they come from git history only.
    const sources = new Map([["https://x.test/", ["recipes"]]]);
    const before = sitemapLastmods(sources, parseGitLog(LOG));
    vi.useFakeTimers({ now: new Date("2099-01-01T00:00:00Z") });
    expect(sitemapLastmods(sources, parseGitLog(LOG))).toEqual(before);
    expect(before.get("https://x.test/")).toBe("2026-09-10");
  });

  it("is omitted entirely without history", () => {
    expect(sitemapLastmods(pageSources(), null).size).toBe(0);
  });
});

describe("page sources", () => {
  it("name every hand-written page, and only those", () => {
    expect(Object.keys(PAGE_SOURCES).sort()).toEqual(
      [...INDEXABLE_PATHS].sort(),
    );
  });

  it("cover every URL the sitemap advertises, with paths that exist", () => {
    const sources = pageSources();
    expect([...sources.keys()].sort()).toEqual(allIndexableUrls().sort());
    for (const [url, paths] of sources) {
      expect(paths.length, url).toBeGreaterThan(0);
      for (const p of paths) expect(existsSync(join(repo, p)), p).toBe(true);
    }
  });

  // A shallow clone gives no dates, so the build omits every lastmod. Both
  // workflows that build the site fetch full history.
  const times = lastCommitTimes();
  it.skipIf(times === null)(
    "date every hand-written page from this checkout's history",
    () => {
      // Corpus pages are excluded. An uncommitted transcription has no date yet.
      const lastmods = sitemapLastmods(pageSources(), times);
      for (const path of INDEXABLE_PATHS)
        expect(lastmods.get(`${SITE_URL}${path}`), path).toMatch(
          /^\d{4}-\d{2}-\d{2}$/,
        );
    },
  );

  it.each([
    [".github/workflows/deploy-pages.yml"],
    [".github/workflows/validate.yml"],
  ])("%s checks out full history", (file) => {
    expect(readFileSync(join(repo, file), "utf8")).toMatch(/fetch-depth: 0/);
  });
});
