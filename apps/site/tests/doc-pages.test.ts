import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  allIndexableUrls,
  anchorsOf,
  buildAgentsMd,
  buildLlmsTxt,
  docPagePath,
  docPageUrls,
  SERVED_MD,
  SITE_URL,
  SPEC_INDEX_PATH,
} from "../tools/gen.mjs";

const site = fileURLToPath(new URL("..", import.meta.url));
const repo = join(site, "..", "..");
const md = (p: string) => readFileSync(join(repo, p), "utf8");
const pageFile = (path: string) => join(site, path, "index.html");
const page = (path: string) => readFileSync(pageFile(path), "utf8");
const ids = (html: string) =>
  new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));

const pagePaths = docPageUrls().map((u) => u.slice(SITE_URL.length));

// A site path resolves when the build writes a page there, or `public/` holds
// the file. The schema is served at its `$id`, which has no extension.
const servedAt = (path: string) =>
  path.endsWith("/")
    ? existsSync(pageFile(path))
    : existsSync(join(site, "public", path.slice(1)));

/** Whether `path#fragment` lands on the built site, fragment included. */
function resolves(path: string, fragment: string): string | null {
  if (!servedAt(path)) return "no such page";
  if (!fragment) return null;
  if (path.endsWith("/"))
    return ids(page(path)).has(fragment) ? null : "no element with that id";
  if (path.endsWith(".md")) {
    const source = path.slice(1);
    return anchorsOf(md(source)).has(fragment)
      ? null
      : "no heading with that anchor";
  }
  return null;
}

describe("doc pages", () => {
  it("every served doc has a page at its path without .md, beside the spec index", () => {
    for (const p of SERVED_MD) {
      expect(docPagePath(p)).toBe(
        p === "docs/README.md" ? "/docs/" : `/${p.slice(0, -3)}/`,
      );
      expect(existsSync(pageFile(docPagePath(p))), p).toBe(true);
    }
    expect(existsSync(pageFile(SPEC_INDEX_PATH))).toBe(true);
    expect(pagePaths).toHaveLength(SERVED_MD.length + 1);
  });

  // A fragment cited against the markdown must land on the page too, or a
  // reader who drops `.md` from a link loses the section it pointed at.
  it.each(SERVED_MD)("%s — every heading anchor is an id on its page", (p) => {
    const have = ids(page(docPagePath(p)));
    for (const a of anchorsOf(md(p))) expect(have.has(a), `#${a}`).toBe(true);
  });

  it.each(pagePaths)(
    "%s — every on-site link and fragment resolves",
    (path) => {
      const html = page(path);
      for (const [, href] of html.matchAll(/<a href="([^"]+)"/g)) {
        if (!href || /^(https?:|mailto:)/.test(href)) continue;
        const [target = "", fragment = ""] = href.split("#");
        const where = target || path;
        expect(resolves(where, fragment), `${href} on ${path}`).toBeNull();
      }
    },
  );

  it.each(pagePaths)(
    "%s — links the pages, not their markdown copies",
    (path) => {
      const html = page(path);
      const mdLinks = [...html.matchAll(/<a href="(\/docs\/[^"#]+\.md)[^"]*"/g)]
        .map((m) => m[1])
        .filter(
          (h) => h !== `/${SERVED_MD.find((p) => docPagePath(p) === path)}`,
        );
      expect(mdLinks).toEqual([]);
    },
  );

  it.each(pagePaths)("%s — ships no script but analytics", (path) => {
    const scripts = [...page(path).matchAll(/<script[^>]*src="([^"]+)"/g)].map(
      (m) => m[1],
    );
    expect(scripts).toEqual(["/src/lib/analytics.ts"]);
  });

  it("is advertised by the sitemap, llms.txt and agents.md", () => {
    const all = allIndexableUrls();
    for (const u of docPageUrls()) expect(all).toContain(u);
    expect(buildLlmsTxt()).toContain(`${SITE_URL}${SPEC_INDEX_PATH}`);
    expect(buildAgentsMd()).toContain(`GET ${SITE_URL}${SPEC_INDEX_PATH}`);
  });
});

// Every citation of the canonical host's docs, in any tracked file, lands on
// the site this build writes: a page by its id, a markdown copy by its heading.
describe("spec citations across the repository", () => {
  const tracked = execFileSync("git", ["ls-files"], {
    cwd: repo,
    encoding: "utf8",
  })
    .split("\n")
    .filter((f) => /\.(md|mjs|mts|ts|tsx|json|html|txt|yml)$/.test(f))
    // The harness seeds a dead canonical link there to prove its checker fails.
    .filter((f) => f !== "tools/validate-fixtures.mjs");
  const cited = new Map<string, string>();
  for (const f of tracked) {
    const text = readFileSync(join(repo, f), "utf8");
    for (const [url] of text.matchAll(
      /https:\/\/coffeejson\.org\/docs[^\s)"'`<>\]]*/g,
    ))
      cited.set(url.replace(/[.,;:]+$/, ""), f);
  }

  it("finds citations to check", () => {
    expect(cited.size).toBeGreaterThan(3);
  });

  it("every one resolves on the built site", () => {
    const dead: string[] = [];
    for (const [url, file] of cited) {
      const [rest = "", fragment = ""] = url.slice(SITE_URL.length).split("#");
      // GitHub Pages redirects a directory without its slash to the slash form.
      const path = rest === "/docs" ? "/docs/" : rest;
      const why = resolves(path, fragment);
      if (why) dead.push(`${url} (${file}): ${why}`);
    }
    expect(dead).toEqual([]);
  });
});
