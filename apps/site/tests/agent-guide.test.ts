import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  EXAMPLES,
  PITFALLS,
  SYSTEM_PROMPT,
} from "../src/lib/agent-examples.mjs";
import {
  guideHeadings,
  guideHrefs,
  guideHtml,
  guideMarkdown,
} from "../src/lib/agent-guide.mjs";
import { CRAWLER_POLICY, LICENSE_CORPUS, PRIVACY } from "../src/lib/footer.mjs";
import { esc } from "../src/lib/text.mjs";
import { buildAgentsMd, SITE_URL } from "../tools/gen.mjs";

const html = guideHtml();
const md = guideMarkdown(SITE_URL);
const agentsMd = buildAgentsMd();

// `/agents/` and `/agents.md` are the same guide twice. The guide is authored
// once, in `agent-guide.mjs`, so they cannot disagree — this file enforces
// it. A section, a link, an example or a pitfall that reaches one surface and
// not the other is the bug.
describe("the two agent surfaces render one guide", () => {
  it("gives both the same sections, in the same order", () => {
    const headings = guideHeadings();
    expect(headings.length).toBeGreaterThan(0);
    const inHtml = [...html.matchAll(/<h2>([^<]+)<\/h2>/g)].map((m) => m[1]);
    const inMd = [...md.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
    expect(inHtml).toEqual(headings.map(esc));
    expect(inMd).toEqual(headings);
  });

  // The one deliberate difference. A relative href resolves nowhere in a file
  // an agent fetched on its own, so markdown carries the canonical host.
  it("points both at the same targets, absolute only in markdown", () => {
    const hrefs = guideHrefs();
    expect(hrefs.length).toBeGreaterThan(0);
    for (const href of hrefs) {
      expect(html, href).toContain(`href="${esc(href)}"`);
      const target = href.startsWith("/") ? `${SITE_URL}${href}` : href;
      expect(md, href).toContain(`](${target})`);
    }
  });

  it("teaches both the same system prompt", () => {
    expect(html).toContain(esc(SYSTEM_PROMPT));
    expect(md).toContain(SYSTEM_PROMPT);
  });

  // The page prints a backticked name as code; the Markdown keeps the backticks.
  // Same words either way, so the page is compared with its tags taken out.
  const words = html.replace(/<\/?code>/g, "");
  const said = (s: string) => esc(s.replace(/`/g, ""));

  it("teaches both every example, document included", () => {
    for (const e of EXAMPLES) {
      expect(html, e.prompt).toContain(esc(e.prompt));
      expect(words, e.prompt).toContain(said(e.note));
      expect(html, e.prompt).toContain(esc(JSON.stringify(e.doc, null, 2)));
      expect(md, e.prompt).toContain(`### ${e.prompt}`);
      expect(md, e.prompt).toContain(e.note);
      expect(md, e.prompt).toContain(JSON.stringify(e.doc, null, 2));
    }
  });

  it("warns both about every pitfall", () => {
    for (const p of PITFALLS) {
      for (const field of [p.wrong, p.right])
        expect(html, p.wrong).toContain(esc(field));
      expect(words, p.wrong).toContain(said(p.why));
      for (const field of [p.wrong, p.right, p.why])
        expect(md, p.wrong).toContain(field);
    }
    // A table row per pitfall, plus the header and the separator.
    expect(md.split("\n").filter((l) => l.startsWith("| ")).length).toBe(
      PITFALLS.length + 2,
    );
  });
});

describe("/agents.md is this site, described for an agent", () => {
  it("opens the way the convention does — a title, then what it is for", () => {
    const lines = agentsMd.split("\n");
    expect(lines[0]).toBe("# Agent Instructions — CoffeeJSON");
    expect(lines[2]).toContain("how AI agents can work with CoffeeJSON");
  });

  // The line that makes the file self-locating for an agent that arrived at it
  // from a guess rather than a link.
  it("names itself as the canonical agent-facing description", () => {
    expect(agentsMd).toContain("`/agents.md`");
    expect(agentsMd).toContain(
      "canonical agent-facing description of this site",
    );
    expect(agentsMd).toContain(`${SITE_URL}/agents/`);
  });

  it("inlines the guide rather than linking to it", () => {
    expect(agentsMd).toContain(md);
    for (const p of PITFALLS) expect(agentsMd).toContain(p.wrong);
    expect(agentsMd).toContain(SYSTEM_PROMPT);
  });

  // Every surface it advertises has to be one the build writes; a
  // description that sends an agent to a 404 is worse than no description.
  it("advertises only surfaces on the canonical host", () => {
    const gets = [...agentsMd.matchAll(/`GET ([^`]+)`/g)].map(
      (m) => m[1] ?? "",
    );
    expect(gets.length).toBeGreaterThan(8);
    for (const url of gets) expect(url.startsWith(SITE_URL), url).toBe(true);
  });

  it("says plainly that there is nothing to call", () => {
    expect(agentsMd).toContain("No account, no key, no endpoint to call");
  });

  it("is markdown, not markup", () => {
    expect(agentsMd).not.toMatch(
      /<\/?(p|h[1-6]|a|code|pre|table|strong|em|ol|li)\b/,
    );
  });

  // The page gets these from the shared footer builder; markdown has no footer
  // element to hang them on, so it states them itself — and must not lose them.
  it("carries the license, crawler and privacy sentences", () => {
    for (const clause of [LICENSE_CORPUS, CRAWLER_POLICY, PRIVACY]) {
      expect(agentsMd).toContain(clause);
    }
  });

  it("ends with exactly one trailing newline", () => {
    expect(agentsMd.endsWith("\n")).toBe(true);
    expect(agentsMd.endsWith("\n\n")).toBe(false);
  });
});

describe("agents.md and the registries", () => {
  it("names the registries page and the gear registry's list of changes", () => {
    expect(agentsMd).toContain(`\`GET ${SITE_URL}/registries/\``);
    expect(agentsMd).toContain(`\`GET ${SITE_URL}/registries/CHANGELOG.md\``);
  });
});

describe("agents.md says what validates", () => {
  it("names the command line, and does not say core validates", () => {
    expect(agentsMd).not.toContain("`@coffeejson/core` for validation");
    expect(agentsMd).toContain(
      "`npx @coffeejson/cli validate --strict <file>`",
    );
  });
});

describe("the /agents/ page and agents.md name the command line", () => {
  it("gives the validate command in the loop on both surfaces", () => {
    expect(html).toContain(
      "<code>npx @coffeejson/cli validate --strict &lt;file&gt;</code> does it",
    );
    expect(md).toContain(
      "`npx @coffeejson/cli validate --strict <file>` does it",
    );
    expect(agentsMd).toContain(
      "`npx @coffeejson/cli validate --strict <file>` does it",
    );
  });
});

describe("the prompt and its examples teach what the format has", () => {
  const repoFile = (path: string) =>
    JSON.parse(
      readFileSync(new URL(`../../../${path}`, import.meta.url), "utf8"),
    );

  // Read from the schema, so a unit the format gains is asked for here.
  it("names every unit the authoring schema allows on a recipe's quantities", () => {
    const { $defs } = repoFile(
      "docs/schema/coffeejson-1.0.authoring.schema.json",
    );
    const units = new Set(
      [
        "massMeasurement",
        "waterMeasurement",
        "tempMeasurement",
        "pressureMeasurement",
      ].flatMap((def): string[] => $defs[def].properties.unit.enum),
    );
    expect([...units]).toContain("milliliter");
    for (const unit of units)
      expect(SYSTEM_PROMPT, unit).toContain(`"${unit}"`);
  });

  // Against the registry, because the validator accepts an id it does not have.
  it("shows gear as an object whose id the registry has, with a label", () => {
    const ids = new Set(
      (repoFile("registries/gear.json").gear as { id: string }[]).map(
        (g) => g.id,
      ),
    );
    const gear = EXAMPLES.flatMap((e) =>
      (
        (e.doc as { recipes?: Record<string, unknown>[] }).recipes ?? []
      ).flatMap((r) => [
        r["brewer"],
        r["basket"],
        (r["grind"] as Record<string, unknown> | undefined)?.["grinder"],
      ]),
    ).filter((g): g is { id: string; label?: string } => g !== undefined);
    expect(gear.length).toBeGreaterThan(0);
    for (const g of gear) {
      expect(ids.has(g.id), g.id).toBe(true);
      expect(g.label, g.id).toBeTruthy();
    }
  });

  it("warns about an invented gear id and about water by volume", () => {
    expect(
      PITFALLS.some(
        (p) => p.right.includes('"brewer": {') && p.why.includes("`custom`"),
      ),
    ).toBe(true);
    expect(PITFALLS.some((p) => p.right.includes('"milliliter"'))).toBe(true);
  });
});
