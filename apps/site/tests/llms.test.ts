import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  buildAgentsMd,
  buildLlmsFullTxt,
  buildLlmsTxt,
  CLI_LINK,
  INDEXABLE_PATHS,
  SITE_URL,
  SKILLS_LINKS,
} from "../tools/gen.mjs";

const site = fileURLToPath(new URL("..", import.meta.url));
const llms = buildLlmsTxt();

/** Every `[title](url): description` target in the document. */
const links = [...llms.matchAll(/^- \[([^\]]+)\]\(([^)]+)\):/gm)].map((m) => ({
  title: m[1] ?? "",
  url: m[2] ?? "",
}));

describe("llms.txt", () => {
  it("follows the llmstxt.org shape: H1, blockquote summary, link sections", () => {
    const lines = llms.split("\n");
    expect(lines[0]).toBe("# CoffeeJSON");
    expect(lines[2]?.startsWith("> ")).toBe(true);
    expect(llms).toMatch(/^## Specification$/m);
    expect(llms).toMatch(/^## Machine-readable$/m);
  });

  it("links every spec chapter and guide", () => {
    expect(links.length).toBeGreaterThanOrEqual(13);
    for (const t of [
      "Overview",
      "Document envelope",
      "Recipe",
      "Bean",
      "Vocabularies & registries",
      "Versioning & conformance",
    ]) {
      expect(links.map((l) => l.title)).toContain(t);
    }
  });

  // The failure this file exists to prevent. Pages publishes apps/site/dist, so
  // the repo's docs/ is not reachable at the canonical host unless gen copies it
  // in. An llms.txt whose links 404 is worse than none.
  it("has no dead links — every target is a file gen emits or a real page", () => {
    const dead: string[] = [];
    const offsite = new Set([...SKILLS_LINKS.map(([, u]) => u), CLI_LINK[1]]);
    for (const { url } of links) {
      // The skills live in this repository and are not served from this host.
      // They are listed explicitly so a typo cannot add another off-host link.
      if (offsite.has(url)) continue;
      expect(
        url.startsWith(SITE_URL),
        `${url} is not on the canonical host`,
      ).toBe(true);
      const path = url.slice(SITE_URL.length);
      if (INDEXABLE_PATHS.includes(path)) continue;
      if (path.endsWith("/")) {
        if (!existsSync(join(site, path, "index.html"))) dead.push(path);
        continue;
      }
      if (!existsSync(join(site, "public", path))) dead.push(path);
    }
    expect(
      dead,
      `dead llms.txt links (run \`pnpm gen\`): ${dead.join(", ")}`,
    ).toEqual([]);
  });

  it("names the command line that validates", () => {
    expect(llms).toContain("npx @coffeejson/cli validate --strict");
    expect(existsSync(join(site, "../..", "packages/cli/README.md"))).toBe(
      true,
    );
  });

  it("points at skills that exist in this repository", () => {
    expect(
      SKILLS_LINKS.every(([, u]) =>
        u.startsWith("https://github.com/coffeejson-org/coffeejson"),
      ),
    ).toBe(true);
    expect(
      existsSync(
        join(
          site,
          "../..",
          "plugins/coffeejson/skills/coffeejson-author/SKILL.md",
        ),
      ),
    ).toBe(true);
  });

  it("states the CC0 license without implying conditions", () => {
    expect(llms).toMatch(/CC0/);
    expect(llms).toMatch(/no attribution required/i);
  });
});

describe("llms-full.txt", () => {
  const full = buildLlmsFullTxt();

  it("inlines every chapter's real content, not a link to it", () => {
    // Built from a stub reader so the assertion is about assembly, not prose.
    const stub = buildLlmsFullTxt((p) => `CONTENT-OF:${p}`);
    for (const path of [
      "docs/spec/01-overview.md",
      "docs/spec/07-versioning.md",
      "docs/transport.md",
      "docs/integration-guide.md",
    ]) {
      expect(stub).toContain(`CONTENT-OF:${path}`);
      expect(stub).toContain(`<!-- source: ${path} -->`);
    }
  });

  it("is substantial and carries the real spec text", () => {
    expect(full.length).toBeGreaterThan(50_000);
    expect(full).toContain("# CoffeeJSON — the complete specification");
  });

  it("matches what gen wrote to public/", () => {
    const onDisk = join(site, "public/llms-full.txt");
    if (!existsSync(onDisk)) return; // gen runs in pretest; skip if invoked standalone
    expect(readFileSync(onDisk, "utf8")).toBe(full);
  });
});

describe("llms.txt and the registries page", () => {
  it("links the registries page itself, beside the registry files", () => {
    expect(links.map((l) => l.url)).toContain(`${SITE_URL}/registries/`);
  });
});

describe("the schema's JSON addresses", () => {
  const aliases = [
    `${SITE_URL}/schema/coffeejson-1.0.schema.json`,
    `${SITE_URL}/schema/coffeejson-1.0.authoring.schema.json`,
  ];
  const agentsMd = buildAgentsMd();
  it("are given in llms.txt and agents.md, and the site writes both", () => {
    for (const url of aliases) {
      expect(llms).toContain(url);
      expect(agentsMd).toContain(url);
      expect(existsSync(join(site, "public", url.slice(SITE_URL.length)))).toBe(
        true,
      );
    }
  });
});

describe("the quickstart", () => {
  it("is linked from llms.txt and agents.md", () => {
    expect(links.map((l) => l.url)).toContain(`${SITE_URL}/docs/quickstart.md`);
    expect(buildAgentsMd()).toContain(`\`GET ${SITE_URL}/docs/quickstart.md\``);
  });
});

describe("the corpus documents on the agent surfaces", () => {
  it("names the index in llms.txt and agents.md, and no longer says they are unserved", () => {
    const agents = buildAgentsMd();
    expect(links.map((l) => l.url)).toContain(`${SITE_URL}/recipes/index.json`);
    expect(agents).toContain(`${SITE_URL}/recipes/index.json`);
    expect(agents).not.toContain("not served as JSON");
  });
});

describe("llms.txt names units as the wire spells them", () => {
  it("gives the unit tokens, milliliter among them, and no plural", () => {
    expect(llms).toContain("(`gram`, `milliliter`, `celsius`, `bar`)");
    expect(llms).not.toContain("(grams,");
  });
});
