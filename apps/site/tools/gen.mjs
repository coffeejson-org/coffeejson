#!/usr/bin/env node
// Build-time generation for apps/site. Fails the build on an invalid corpus.
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join, posix } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";
// The only workspace import, and no new dependency, because
// `src/pages/recipes.ts` imports the same package. Both use one exporter — the
// corpus pages and `/r` must emit the same Recipe for the same document.
import {
  beanJsonLd,
  decodePayload,
  defaultLabels,
  encodePayload,
  fmtClock,
  fmtFinish,
  fmtMeasurement,
  formatRatio,
  methodLabel,
  normalize,
  originLine,
  processLine,
  recipeJsonLd,
  regionLabel,
  scopeToRecipe,
  vocabularyLabel,
} from "@coffeejson/core";
// The schema comes through the package, not a path into the repo, so these are
// the offline, version-locked bytes any adopter gets.
import runtimeSchema from "@coffeejson/core/schema" with { type: "json" };
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { Marked } from "marked";
// The harness checks every cited `#fragment` against this slug rule, so the
// pages take their heading ids from the same function rather than a second copy.
import { anchorsOf, slug } from "../../../tools/check-doc-links.mjs";
import { releaseFindings } from "../../../tools/check-spec.mjs";
import {
  formatTags,
  frozenTags,
  frozenTree,
  readAtTag,
  versionOf,
} from "../../../tools/cut-spec.mjs";
import { guideMarkdown } from "../src/lib/agent-guide.mjs";
import { originStrip } from "../src/lib/bean-figure.mjs";
// The footers are shared with the hand-written pages, so the license and
// privacy wording has one source across generated and authored HTML.
import {
  CORRECTIONS,
  CRAWLER_POLICY,
  LICENSE_CORPUS,
  PRIVACY,
  QUOTED_PROSE,
  siteFooter,
} from "../src/lib/footer.mjs";
import {
  corpusScale,
  curveFigure,
  pourSeries,
  ratioFigure,
  recipeGlyph,
} from "../src/lib/pour-curve.mjs";
import { roastMark } from "../src/lib/roast-mark.mjs";
import { siteHeader } from "../src/lib/site-header.mjs";
import { esc, slugify } from "../src/lib/text.mjs";

const site = fileURLToPath(new URL("..", import.meta.url));
const repo = join(site, "..", "..");
const die = (msg) => {
  console.error(`gen: ${msg}`);
  process.exit(1);
};

// Every link the site prints is made here, and a reader must be able to open it.
const linkPayload = (doc) => {
  const payload = encodePayload(doc);
  const read = decodePayload(payload);
  if (!read.ok)
    die(
      `${doc.recipes?.[0]?.title ?? doc.beans?.[0]?.name}: no reader opens its share link: ${read.error.kind} (${read.error.detail})`,
    );
  return payload;
};

const ajv = new Ajv2020({ allErrors: true });
addFormats(ajv);
const validate = ajv.compile(runtimeSchema);

// Through `@coffeejson/core`, never a table kept here. A local unit table copies
// a vocabulary the schema defines, and one without `milliliter` renders a
// volume-water recipe with no Water row. A quantity is a point OR a range, and
// a point-only reader prints every roaster's dial-in window as "undefined g".
const fmt = fmtMeasurement;
// `methodLabel` returns "" for an absent method and "Other" for one this build
// does not know; the pages want "Other" for both, so the fallback is stated here
// rather than kept as a second copy of the vocabulary.
const method = (m) => methodLabel(m) || "Other";

// The generated pages are in English, so a document shows the English its
// publisher wrote where it carries some, and its own language where it does not.
const IN_ENGLISH = { locale: "en" };
const project = (doc) => normalize(doc, IN_ENGLISH);

export const SITE_URL = "https://coffeejson.org";

// The TRAILING-SLASH form, because Pages 301s bare `/r`, and a printed QR should
// not depend on a redirect that costs a round trip and can drop the payload.
// Inbound `/r?d=` still works, because the parser reads `location.search` only.
// This is a host detail, and the spec's transport form stays `https://<host>/r?d=`.
export const SHARE_PATH = "/r/?d=";
/** The corpus document the landing page plays back. */
export const HERO_SLUG = "tetsu-kasuya-4-6-basic";

// A link this long makes a dense QR, which a phone camera reads slowly or not
// at all. It warns and never truncates, because a shortened document is a wrong
// one. Measured compressed, the form the viewer's QR button carries.
export const DENSE_URL = 2500;
/** The share link a QR code carries: the payload compressed, as the viewer's own QR button does. */
export const demoUrl = (payload) =>
  `${SITE_URL}${SHARE_PATH}${deflateSync(Buffer.from(payload, "base64url"), { level: 9 }).toString("base64url")}`;
const dense = new Map();
const warnDense = (subject, payload) => {
  const { length } = demoUrl(payload);
  if (length > DENSE_URL) dense.set(subject, length);
};
const reportDense = () => {
  const [longest] = [...dense].sort(([, a], [, b]) => b - a);
  if (longest !== undefined)
    console.warn(
      `gen: WARN compressed, ${dense.size} share link(s) are over ${DENSE_URL} bytes, a dense QR; the longest is ${longest[0]}, ${longest[1]} bytes. Trim a document, never truncate it`,
    );
};

// The ONE source for the sitemap and the robots test. One prefix `Disallow`
// blocks a whole collection, and the test catches a page the sitemap advertises
// while robots.txt blocks it. Paths carry the trailing slash Pages serves, and
// the canonical tags use exactly these URLs.
export const INDEXABLE_PATHS = [
  "/",
  "/validator/",
  "/r/",
  "/recipes/",
  "/generate/",
  "/agents/",
  "/implementations/",
  "/beans/",
  "/showcase/",
  "/embed/",
  "/registries/",
  "/gear/",
  "/varietals/",
];
export const indexableUrls = () =>
  INDEXABLE_PATHS.map((p) => `${SITE_URL}${p}`);

/**
 * The source paths of each hand-written page. A directory includes all files
 * under it. A page's `<lastmod>` is the date of the last commit to one of these
 * paths, and for a corpus document the last commit that changed what it
 * renders. Shared parts, such as the header and the footer, do not count.
 */
export const PAGE_SOURCES = {
  "/": [
    "apps/site/index.html",
    "apps/site/src/pages/landing.ts",
    "apps/site/src/lib/live-document.ts",
    "apps/site/src/lib/draw-on-entry.ts",
    "apps/site/src/lib/json-lines.ts",
    "apps/site/src/lib/faq.mjs",
    "apps/site/src/lib/sample.ts",
    "recipes",
  ],
  "/validator/": [
    "apps/site/validator/index.html",
    "apps/site/src/pages/validator.tsx",
  ],
  "/r/": [
    "apps/site/r/index.html",
    "apps/site/src/pages/r.tsx",
    "apps/site/src/pages/r-shared.tsx",
    "apps/site/src/pages/r-brew.tsx",
    "apps/site/src/pages/r-curve.tsx",
  ],
  "/recipes/": [
    "apps/site/recipes/index.html",
    "apps/site/src/pages/recipes.ts",
    "apps/site/src/lib/recipes-body.ts",
    "recipes",
  ],
  "/generate/": [
    "apps/site/generate/index.html",
    "apps/site/src/pages/generate.tsx",
  ],
  "/agents/": [
    "apps/site/agents/index.html",
    "apps/site/src/pages/agents.ts",
    "apps/site/src/lib/agent-guide.mjs",
    "apps/site/src/lib/agent-examples.mjs",
    "apps/site/src/lib/copy-blocks.ts",
  ],
  "/registries/": [
    "apps/site/registries/index.html",
    "apps/site/src/pages/registries.ts",
    "registries",
  ],
  "/gear/": [
    "apps/site/gear/index.html",
    "apps/site/src/pages/registry-lists.ts",
    "registries/gear.json",
  ],
  "/varietals/": [
    "apps/site/varietals/index.html",
    "apps/site/src/pages/registry-lists.ts",
    "registries/varietals.json",
  ],
  "/implementations/": [
    "apps/site/implementations/index.html",
    "apps/site/src/pages/implementations.ts",
    "apps/site/src/lib/cell-caption.ts",
  ],
  "/beans/": [
    "apps/site/beans/index.html",
    "apps/site/src/pages/beans.ts",
    "apps/site/src/lib/beans-body.ts",
    "recipes",
  ],
  "/showcase/": [
    "apps/site/showcase/index.html",
    "apps/site/src/pages/showcase.ts",
    "apps/site/src/lib/implementations.ts",
    "registries/implementations.json",
  ],
  "/embed/": [
    "apps/site/embed/index.html",
    "apps/site/src/pages/embed.ts",
    "apps/site/src/lib/embed-client.ts",
    "apps/site/src/lib/embed-snippet.ts",
    "apps/site/src/lib/element-attributes.ts",
    "packages/core/README.md",
    "recipes",
  ],
};

/** Each sitemap URL and the source paths of its content. */
export const pageSources = (index = buildIndex(), beans = buildBeansIndex()) =>
  new Map([
    ...INDEXABLE_PATHS.map((p) => [`${SITE_URL}${p}`, PAGE_SOURCES[p]]),
    ...DOC_ENTRIES.map(([, p]) => [`${SITE_URL}${docPagePath(p)}`, [p]]),
    [
      `${SITE_URL}${SPEC_INDEX_PATH}`,
      [...SPEC_DOCS.map(([, p]) => p), "spec/SHA256SUMS"],
    ],
    ...corpusPageSlugs(index).map((s) => [
      `${SITE_URL}${corpusPagePath(s)}`,
      [`recipes/${s}.json`],
    ]),
    ...beans.map((b) => [
      `${SITE_URL}${beanPagePath(b.slug)}`,
      b.documents.map((d) => `recipes/${d.slug}.json`),
    ]),
  ]);

const CORPUS_DOC = /^recipes\/(?!catalog\.json$)[^/]+\.json$/;

/**
 * What the pages render of a corpus document: its projection and its JSON-LD.
 * The envelope's version string is in neither, so a commit restating it is not
 * a change to any page.
 */
export function renderedContent(text) {
  if (text === null) return null;
  try {
    const doc = JSON.parse(text);
    return JSON.stringify([
      normalize(doc),
      project(doc),
      (doc.recipes ?? []).map((_, i) => recipeJsonLd(doc, i, IN_ENGLISH)),
      (doc.beans ?? []).map((_, i) => beanJsonLd(doc, i, IN_ENGLISH)),
    ]);
  } catch {
    return text;
  }
}

/**
 * Parses `git log --name-only --format="@%ct %H"` into path → the newest commit
 * time, in Unix seconds. Given `read`, which returns the file at each
 * `<rev>:<path>` or null, a corpus document's time is instead that of the
 * newest commit whose parent rendered differently from the newest version.
 */
export function parseGitLog(log, read) {
  const history = new Map();
  let time = 0;
  let commit = "";
  for (const line of log.split("\n")) {
    if (line.startsWith("@")) {
      const [t, c = ""] = line.slice(1).split(" ");
      time = Number(t);
      commit = c;
    } else if (line) {
      if (!history.has(line)) history.set(line, []);
      history.get(line).push({ time, commit });
    }
  }
  const docs = read
    ? [...history].filter(([path]) => CORPUS_DOC.test(path))
    : [];
  const files = read?.(
    docs.flatMap(([path, commits]) => [
      `${commits[0].commit}:${path}`,
      ...commits.map((c) => `${c.commit}^:${path}`),
    ]),
  );
  const times = new Map();
  for (const [path, commits] of history)
    times.set(path, Math.max(...commits.map((c) => c.time)));
  for (const [path, commits] of docs) {
    const now = renderedContent(files.get(`${commits[0].commit}:${path}`));
    const changed = commits.find(
      (c) => renderedContent(files.get(`${c.commit}^:${path}`)) !== now,
    );
    times.set(path, (changed ?? commits.at(-1)).time);
  }
  return times;
}

/** Each `<rev>:<path>` → that file's text, or null where it does not exist. */
function gitFiles(git, revs) {
  const out = git(["cat-file", "--batch"], `${revs.join("\n")}\n`);
  const files = new Map();
  let at = 0;
  for (const rev of revs) {
    const end = out.indexOf(10, at);
    const size = out.toString("utf8", at, end).match(/^\S+ blob (\d+)$/)?.[1];
    at = end + 1;
    if (size === undefined) {
      files.set(rev, null);
      continue;
    }
    files.set(rev, out.toString("utf8", at, at + Number(size)));
    at += Number(size) + 1;
  }
  return files;
}

/**
 * The last commit time of each path on this branch. Returns `null` for a
 * shallow clone or when git fails. A shallow clone has one commit, so all pages
 * get the same date. Search engines ignore dates like that.
 */
export function lastCommitTimes(cwd = repo) {
  const run = (args, input) =>
    execFileSync("git", args, {
      cwd,
      input,
      maxBuffer: 256 * 1024 * 1024,
      stdio: [input === undefined ? "ignore" : "pipe", "pipe", "ignore"],
    });
  const git = (...args) => run(args).toString("utf8");
  try {
    if (git("rev-parse", "--is-shallow-repository").trim() === "true")
      return null;
    // With --first-parent, a file's date is when it reached this branch,
    // not when someone wrote it on another branch.
    return parseGitLog(
      git(
        "-c",
        "core.quotePath=false",
        "log",
        "--first-parent",
        "--diff-merges=first-parent",
        "--name-only",
        "--format=@%ct %H",
      ),
      (revs) => gitFiles(run, revs),
    );
  } catch {
    return null;
  }
}

/** The `YYYY-MM-DD` date of the newest commit to any source, or undefined. */
export function lastmodOf(sources, times) {
  let latest = 0;
  for (const [path, t] of times)
    if (sources.some((s) => path === s || path.startsWith(`${s}/`)))
      latest = Math.max(latest, t);
  return latest
    ? new Date(latest * 1000).toISOString().slice(0, 10)
    : undefined;
}

/** URL → lastmod for each URL with a dated source. Empty without git history. */
export function sitemapLastmods(
  sources = pageSources(),
  times = lastCommitTimes(),
) {
  const out = new Map();
  if (!times) return out;
  for (const [url, paths] of sources) {
    const d = lastmodOf(paths, times);
    if (d) out.set(url, d);
  }
  return out;
}

export function buildSitemap(urls = indexableUrls(), lastmods = new Map()) {
  const body = urls
    .map((u) => {
      const d = lastmods.get(u);
      return `  <url><loc>${u}</loc>${d ? `<lastmod>${d}</lastmod>` : ""}</url>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

// The llmstxt.org format: an H1, a blockquote summary, then link sections. Both
// files are DERIVED — llms.txt from the doc registry
// below, llms-full.txt from the markdown on disk — because a hand-maintained copy
// of a spec goes stale silently.

const SUMMARY =
  "CoffeeJSON is an open, locale-neutral JSON format for sharing coffee recipes, beans, and tastings.";

// title · path in the repo · one-line description. Order is reading order.
const SPEC_DOCS = [
  [
    "Overview",
    "docs/spec/01-overview.md",
    "What CoffeeJSON is, the design rules, and how to read the spec",
  ],
  [
    "Document envelope",
    "docs/spec/02-envelope.md",
    "The top-level shape: the `coffeejson` version string, `recipes[]`, `beans[]`, `tastings[]`",
  ],
  [
    "Recipe",
    "docs/spec/03-recipe.md",
    "Recipe fields: quantities, `basis`, steps, grind, gear, attribution, scaling",
  ],
  [
    "Bean",
    "docs/spec/04-bean.md",
    "Bean identity: roaster, origin, process, roast level, altitude",
  ],
  [
    "Tasting",
    "docs/spec/05-tasting.md",
    "How a brewed cup turned out: the drinker's impression, and what an instrument read",
  ],
  [
    "Vocabularies & registries",
    "docs/spec/06-vocabularies.md",
    "The controlled value sets, how they extend, and the fallback rules",
  ],
  [
    "Versioning & conformance",
    "docs/spec/07-versioning.md",
    "Compatibility contract, reserved extensions, what conformance requires",
  ],
];

const GUIDE_DOCS = [
  [
    "Quickstart",
    "docs/quickstart.md",
    "Install, write and validate one document from npm: the command line, a pour-over recipe, and which version number is which",
  ],
  [
    "Integration guide",
    "docs/integration-guide.md",
    "The consumer and producer checklists: intake, decode, fallback rules, preservation, authoring lint, share links",
  ],
  [
    "Transport",
    "docs/transport.md",
    "Carrying a document in a URL or QR code: encoding, size limits, fallbacks",
  ],
];

const link = (title, url, description) =>
  `- [${title}](${url}): ${description}`;
const docUrl = (p) => `${SITE_URL}/${p}`;

// Where a repo path lives when it is not served from the site. Blob URLs so a
// file target renders; GitHub redirects a directory hit to /tree/ itself.
export const GITHUB_BLOB =
  "https://github.com/coffeejson-org/coffeejson/blob/main";

// The agent skills live in this repository and are not served from this host,
// so llms.txt links them on GitHub. `tests/llms.test.ts` allows exactly these.
const SKILLS_REPO = "https://github.com/coffeejson-org/coffeejson";
const SKILLS_PATH = `${SKILLS_REPO}/tree/main/plugins/coffeejson`;
/** The command line's README, the one other off-host link llms.txt carries. */
export const CLI_LINK = [
  "Command line",
  `${SKILLS_REPO}/tree/main/packages/cli`,
  "`npx @coffeejson/cli validate --strict <file>` (or `pnpm dlx`, `bunx`) checks a file against the authoring schema, and reports a `brand` or `model` beside a registered gear id (an id the registry lacks is not reported), one line per issue; `decode` prints the document a share link carries, and `encode` turns a document into one",
];
export const SKILLS_LINKS = [
  [
    "Agent skills",
    SKILLS_PATH,
    "Three skills for a coding agent that reads `SKILL.md`. Install with `npx skills add coffeejson-org/coffeejson`, or as a Claude Code plugin",
  ],
  [
    "coffeejson-schema",
    `${SKILLS_PATH}/skills/coffeejson-schema`,
    "Changing the format: validating the schema and corpora, designing a field, renaming or reshaping, landing it fixture-first",
  ],
  [
    "coffeejson-integration",
    `${SKILLS_PATH}/skills/coffeejson-integration`,
    "Adding CoffeeJSON to an app, service, site or script: intake and export checklists, failure vocabulary, version gate, transport bindings, conformance proof",
  ],
  [
    "coffeejson-author",
    `${SKILLS_PATH}/skills/coffeejson-author`,
    "Turning one published source into a document: faithful transcription, where each fact lands, vocabularies and registries, authoring lint",
  ],
];

// Every markdown file the site serves under /docs/ — the two llms lists plus
// the docs index, which other docs link as their directory map.
export const SERVED_MD = [
  ...SPEC_DOCS.map(([, p]) => p),
  ...GUIDE_DOCS.map(([, p]) => p),
  "docs/README.md",
];
const SERVED_MD_SET = new Set(SERVED_MD);

// Pages publishes apps/site/dist, so the repo's docs/ is NOT reachable at the
// canonical host without this copy. REPLACED, not written over: a doc removed or
// renamed in the repository would otherwise stay served from an earlier build.
export function writeServedMarkdown(publicDir) {
  rmSync(join(publicDir, "docs"), { recursive: true, force: true });
  for (const path of SERVED_MD) {
    const dest = join(publicDir, path);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(
      dest,
      rewriteDocLinks(readFileSync(join(repo, path), "utf8"), path),
    );
  }
}

/** The page for a served doc: its repository path without `.md`, the index at `/docs/`. */
export const docPagePath = (p) =>
  p === "docs/README.md" ? "/docs/" : `/${p.replace(/\.md$/, "")}/`;
export const SPEC_INDEX_PATH = "/docs/spec/";

// Relative links resolve on GitHub and not from the site root (`../schema/…`
// escapes /docs/), so a served copy gets each relative target resolved to the
// URL the site serves it at. The markdown copies link markdown, absolute; the
// pages link pages, site-relative. Pure fragments and absolute URLs pass.
function docLinkUrl(rawTarget, docPath, { page = false } = {}) {
  if (!rawTarget || rawTarget.startsWith("#")) return null;
  if (/^[a-z][a-z0-9+.-]*:/i.test(rawTarget)) return null;
  const hash = rawTarget.indexOf("#");
  const target = hash === -1 ? rawTarget : rawTarget.slice(0, hash);
  const frag = hash === -1 ? "" : rawTarget.slice(hash);
  const resolved = posix
    .normalize(posix.join(posix.dirname(docPath), target))
    .replace(/\/$/, "");
  const host = page ? "" : SITE_URL;
  let url;
  if (resolved === "docs/schema/coffeejson-1.0.schema.json")
    url = `${host}/schema/1.0`;
  else if (resolved === "docs/schema/coffeejson-1.0.authoring.schema.json")
    url = `${host}/schema/authoring/1.0`;
  else if (SERVED_MD_SET.has(resolved))
    url = page ? docPagePath(resolved) : `${SITE_URL}/${resolved}`;
  else if (page && resolved === "docs/spec") url = SPEC_INDEX_PATH;
  else if (resolved.startsWith("registries/")) url = `${host}/${resolved}`;
  else url = `${GITHUB_BLOB}/${resolved}`;
  return `${url}${frag}`;
}

export function rewriteDocLinks(markdown, docPath) {
  return markdown.replace(/\]\(([^)]+)\)/g, (whole, inside) => {
    const [rawTarget, ...titleParts] = inside.split(/\s+/);
    const url = docLinkUrl(rawTarget, docPath);
    if (url === null) return whole;
    const title = titleParts.length ? ` ${titleParts.join(" ")}` : "";
    return `](${url}${title})`;
  });
}

export function buildLlmsTxt() {
  return [
    "# CoffeeJSON",
    "",
    `> ${SUMMARY}`,
    "",
    "## Specification",
    "",
    ...SPEC_DOCS.map(([t, p, d]) => link(t, docUrl(p), d)),
    link(
      "The specification as web pages",
      `${SITE_URL}${SPEC_INDEX_PATH}`,
      "Every chapter and guide rendered as HTML at its markdown path without `.md`, with the same section anchors",
    ),
    "",
    "## Guides",
    "",
    ...GUIDE_DOCS.map(([t, p, d]) => link(t, docUrl(p), d)),
    "",
    "## Machine-readable",
    "",
    link(
      "JSON Schema (1.x)",
      `${SITE_URL}/schema/1.0`,
      `The normative schema, served at its \`$id\`. Validate any document against this. The same bytes are at ${SITE_URL}/schema/coffeejson-1.0.schema.json, served as \`application/json\``,
    ),
    link(
      "Authoring schema",
      `${SITE_URL}/schema/authoring/1.0`,
      `Stricter variant for generators: rejects unknown keys apart from the reserved \`ext\`, so a typo fails loudly instead of being ignored. The same bytes are at ${SITE_URL}/schema/coffeejson-1.0.authoring.schema.json, served as \`application/json\``,
    ),
    link(
      "Registries",
      `${SITE_URL}/registries/`,
      "The page that says what each registry holds, how to take a newer copy, and what the gear registry's newest version changed",
    ),
    link(
      "Coffee gear database",
      `${SITE_URL}/gear/`,
      "The gear registry as a page: every grinder, brewer, basket, scale and kettle with its id",
    ),
    link(
      "Coffee variety names",
      `${SITE_URL}/varietals/`,
      "The varietal registry as a page: every name with its synonyms, kind and species",
    ),
    link(
      "Gear registry",
      `${SITE_URL}/registries/gear.json`,
      "Coffee grinders, brewers, baskets, scales and kettles: a stable id, a name, and brand and model. CC0, useful without the format",
    ),
    link(
      "Varietal registry",
      `${SITE_URL}/registries/varietals.json`,
      "Coffee variety names with their synonyms and breeding codes. CC0, useful without the format",
    ),
    link(
      "Addition-type registry",
      `${SITE_URL}/registries/addition-types.json`,
      "Recommended values for an addition's type — an open set, so any other string is valid",
    ),
    link(
      "Producer-role registry",
      `${SITE_URL}/registries/producer-roles.json`,
      "Recommended values for a party's role — an open set, so any other string is valid",
    ),
    link(
      "Corpus index",
      `${SITE_URL}/recipes/index.json`,
      "Every transcribed corpus document with its address, title and source. Each document is served at /recipes/<slug>.json, as committed",
    ),
    link(
      "Implementations registry",
      `${SITE_URL}/registries/implementations.json`,
      "Self-declared implementations — apps, services, libraries — and the transport surfaces each reads and writes",
    ),
    link(
      "Full spec as one document",
      `${SITE_URL}/llms-full.txt`,
      "Every chapter concatenated, for loading into a single context",
    ),
    link(
      "Agent instructions",
      `${SITE_URL}/agents.md`,
      "What this site serves, how to emit and validate a document, and what the crawl policy asks",
    ),
    "",
    "## Tools",
    "",
    link(
      "Validator",
      `${SITE_URL}/validator/`,
      "Check a pasted document, URL or file against the schema, in the browser",
    ),
    link(...CLI_LINK),
    link(
      "Recipe directory",
      `${SITE_URL}/recipes/`,
      "Transcribed real recipes as valid documents, each linking its source. The same corpus by bag at ?view=beans, with bean identity, roaster, origin and recipes",
    ),
    link(
      "Generator",
      `${SITE_URL}/generate/`,
      "Build a document from a form, then share it as a link, QR code or file",
    ),
    link(
      "For AI agents",
      `${SITE_URL}/agents/`,
      "How to emit valid CoffeeJSON: a system prompt, examples, common mistakes, and the validate-and-fix loop",
    ),
    link(
      "Implementations",
      `${SITE_URL}/implementations/`,
      "Reference SDKs for TypeScript, Swift and Python, the conformance corpus, and the registry of apps that read and write the format",
    ),
    link(
      "Showcase",
      `${SITE_URL}/showcase/`,
      "Where a document goes: between two apps, on a bag as a QR code, in a share link, on a web page as schema.org Recipe or Product, in a file. Also the software that reads and writes it",
    ),
    link(
      "Embed",
      `${SITE_URL}/embed/`,
      "The <coffee-json> element: a script tag and one element show a document as a card on any web page. Snippets for every corpus recipe and bag, and the attributes",
    ),
    "",
    "## Agent skills",
    "",
    ...SKILLS_LINKS.map(([t, u, d]) => link(t, u, d)),
    "",
    "## Notes",
    "",
    "- License: CC0, with no attribution required, for the spec prose, schema, fixtures, registries, and the corpus's structure and transcription. Quoted roaster prose in corpus documents remains its source's. The SDK packages are Apache-2.0.",
    "- Units are explicit and canonical (`gram`, `milliliter`, `celsius`, `bar`) — never inferred from locale.",
    "- Minimum valid document: the `coffeejson` version string and one element in `beans` or `recipes`. A recipe requires a `title`, a `coffee` quantity, and a `water` quantity or a `ratio`, or a `yield` when its `basis` is `yield`. A reader must ignore members it does not know.",
    "",
  ].join("\n");
}

// `/agents.md` follows the convention its name carries. It does not teach the
// format. It describes THIS SITE for an agent — what it serves, what it can be
// asked for, and what it asks back. The emission guide is inlined rather than
// linked, because emitting a valid document is what an agent comes here to do,
// and a file it already fetched saves a second round trip.
//
// `llms.txt` stays the llmstxt.org link index rather than a mirror of this. The
// two answer different questions — "what is published here" and "how do I act
// here" — and merging them would lose the index without improving this file.
export function buildAgentsMd(guide = guideMarkdown(SITE_URL)) {
  const doc = (title, path, description) =>
    `- **${title}** — \`GET ${path}\`. ${description}`;
  return `${[
    "# Agent Instructions — CoffeeJSON",
    "",
    `This document describes how AI agents can work with CoffeeJSON at ${SITE_URL}.`,
    "",
    `> ${SUMMARY}`,
    "",
    "There is no service here. No account, no key, no endpoint to call: every surface below is a plain unauthenticated GET of a static file.",
    "",
    "## What an agent does here",
    "",
    "1. **Emit** a CoffeeJSON document from a source — a brew guide, a bag, a product page. The guide for that is inlined below.",
    "2. **Validate** it against the authoring schema, and fix what it rejects.",
    "3. **Read** the specification, a chapter at a time or all at once.",
    "4. **Consume** documents in your own software, through a published SDK or your own parser.",
    "",
    "## Machine-readable surfaces",
    "",
    doc(
      "Schema",
      `${SITE_URL}/schema/1.0`,
      `The normative runtime schema, served at its \`$id\`. Permissive by design: a reader ignores unknown members. The same bytes are at \`${SITE_URL}/schema/coffeejson-1.0.schema.json\`, served as \`application/json\`.`,
    ),
    doc(
      "Authoring schema",
      `${SITE_URL}/schema/authoring/1.0`,
      `The strict variant. Closes every object except the reserved \`ext\`, so a typo fails loudly. **Generators validate against this one.** The same bytes are at \`${SITE_URL}/schema/coffeejson-1.0.authoring.schema.json\`, served as \`application/json\`.`,
    ),
    doc(
      "Specification",
      `${SITE_URL}/docs/spec/01-overview.md`,
      `Seven chapters, \`01-overview\` through \`07-versioning\`, served as markdown.`,
    ),
    doc(
      "Quickstart",
      `${SITE_URL}/docs/quickstart.md`,
      "Install, write and validate one document with `npx @coffeejson/cli`.",
    ),
    doc(
      "Integration guide",
      `${SITE_URL}/docs/integration-guide.md`,
      "The consumer and producer checklists. `/docs/transport.md` covers URLs and QR codes.",
    ),
    doc(
      "Whole specification, one file",
      `${SITE_URL}/llms-full.txt`,
      "Every chapter concatenated, for loading into a single context.",
    ),
    doc(
      "Link index",
      `${SITE_URL}/llms.txt`,
      "Every published surface as an llmstxt.org index.",
    ),
    doc(
      "Registries",
      `${SITE_URL}/registries/gear.json`,
      "Curated open value sets. Also `varietals`, `addition-types`, `producer-roles` and `implementations`, which lists software that reads and writes the format.",
    ),
    doc(
      "Registries page",
      `${SITE_URL}/registries/`,
      "What each registry holds, under CC0, how to take a newer copy, and what the gear registry's newest version changed.",
    ),
    doc(
      "Gear registry changes",
      `${SITE_URL}/registries/CHANGELOG.md`,
      "Every dated version of `gear.json`: entries added, and each id renamed with its old id kept as an alias.",
    ),
    doc("Sitemap", `${SITE_URL}/sitemap.xml`, "Every indexable page."),
    doc(
      "Crawl policy",
      `${SITE_URL}/robots.txt`,
      "Search indexing, AI retrieval and AI training welcome.",
    ),
    "",
    `**Agent discovery:** this document (\`/agents.md\`) is the canonical agent-facing description of this site. ${SITE_URL}/agents/ renders it for browsers.`,
    "",
    "## The corpus",
    "",
    "Real recipes transcribed from published sources, each naming and linking its own.",
    "",
    doc(
      "Directory",
      `${SITE_URL}/recipes/`,
      "Every transcribed recipe. The same corpus by bag at `?view=beans`.",
    ),
    doc(
      "One recipe",
      `${SITE_URL}/recipes/<slug>/`,
      "HTML carrying a schema.org `Recipe` as `ld+json`.",
    ),
    doc(
      "One bag",
      `${SITE_URL}/beans/<slug>/`,
      "HTML carrying a schema.org `Product` as `ld+json`.",
    ),
    "",
    `Each corpus document is served as JSON at \`${SITE_URL}/recipes/<slug>.json\`, byte for byte the file under \`recipes/\` in https://github.com/coffeejson-org/coffeejson, and \`${SITE_URL}/recipes/index.json\` lists every one with its address, title and source. The host types files by extension, so they arrive as \`application/json\`, not \`application/vnd.coffeejson+json\`. A document is removed when its source is gone, and its address then returns 404.`,
    "",
    "## Tools",
    "",
    "- **Agent skills** — `npx skills add coffeejson-org/coffeejson` installs three: changing the format, adding it to a product, and turning a published source into a document.",
    "- **Command line** — `npx @coffeejson/cli validate --strict <file>` (or `pnpm dlx`, `bunx`) checks a file against the authoring schema, reports a `brand` or `model` beside a registered gear id (an id the registry lacks is not reported), and prints one line per issue. The same command decodes a share link (`decode`) and encodes a document as one (`encode`).",
    "- **TypeScript** — `npm install @coffeejson/core` (or `pnpm add`, `bun add`) for types, normalization, share-link encoding and schema.org export. It ships both schemas for a validator you bring, and includes none. `@coffeejson/react` renders a document.",
    "- **Swift** — `coffeejson-swift`, at https://github.com/coffeejson-org/coffeejson-swift.",
    "- **Python** — `pip install coffeejson` (or `uv add`), at https://github.com/coffeejson-org/coffeejson-python.",
    `- **In a browser** — ${SITE_URL}/validator/ checks a pasted document entirely client-side, and ${SITE_URL}/generate/ builds one from a form.`,
    "",
    // The wrapper sets the document's structure, so the heading over the guide
    // is here rather than in `GUIDE` — the page has an `<h1>` saying it already.
    "## Emitting a document",
    "",
    guide,
    "---",
    "",
    `${LICENSE_CORPUS} ${CRAWLER_POLICY} ${PRIVACY}`,
  ].join("\n")}\n`;
}

export function buildLlmsFullTxt(
  read = (p) => readFileSync(join(repo, p), "utf8"),
) {
  const parts = [
    "# CoffeeJSON — the complete specification",
    "",
    `> ${SUMMARY}`,
    "",
    `Generated from the repository. Canonical home: ${SITE_URL}`,
    "",
    "---",
    "",
  ];
  for (const [, path] of [...SPEC_DOCS, ...GUIDE_DOCS]) {
    parts.push(
      `<!-- source: ${path} -->`,
      "",
      rewriteDocLinks(read(path).trimEnd(), path),
      "",
      "---",
      "",
    );
  }
  return parts.join("\n");
}

// The corpus, read once in catalog order and validated. Both projections below
// — the recipe index and the bean index — read this same list, so the two views
// of /recipes can never disagree about which documents exist or what they say.
function readCorpus() {
  const dir = join(repo, "recipes");
  const catalog = JSON.parse(readFileSync(join(dir, "catalog.json"), "utf8"));
  const files = readdirSync(dir).filter(
    (f) => f.endsWith(".json") && f !== "catalog.json",
  );
  const fileSlugs = new Set(files.map((f) => basename(f, ".json")));
  const catSlugs = new Set(catalog.recipes.map((r) => r.slug));
  for (const s of catSlugs)
    if (!fileSlugs.has(s)) die(`catalog names ${s}.json which does not exist`);
  for (const s of fileSlugs)
    if (!catSlugs.has(s)) die(`${s}.json has no catalog entry`);

  return catalog.recipes.map((entry) => {
    const doc = JSON.parse(
      readFileSync(join(dir, `${entry.slug}.json`), "utf8"),
    );
    if (!validate(doc))
      die(
        `${entry.slug}.json is not a valid CoffeeJSON document:\n` +
          (validate.errors ?? [])
            .map((e) => `  ${e.instancePath || "/"} ${e.message}`)
            .join("\n"),
      );
    return { entry, doc };
  });
}

/** Slugs that would shadow the served index or the catalog beside the documents. */
const RESERVED_CORPUS_SLUGS = new Set(["index", "catalog"]);

/** `/recipes/index.json`: where each corpus document is served, in catalog order. */
export function corpusDocumentIndex(corpus = readCorpus()) {
  return {
    $comment:
      "The documents of the CoffeeJSON corpus served on this site, in the repository's catalog order. Generated at build time; not itself a CoffeeJSON document. Each url serves the repository file byte for byte. A document leaves this list, and its url stops resolving, when it is removed from the corpus because its source is gone.",
    documents: corpus.map(({ entry, doc }) => ({
      slug: entry.slug,
      url: `${SITE_URL}/recipes/${entry.slug}.json`,
      title: doc.recipes?.length
        ? corpusPageMeta(entry, doc).title.replace(/ — CoffeeJSON$/, "")
        : (project(doc).beans[0]?.name ?? entry.slug),
      source_label: entry.attribution.source_label,
      transcribed: entry.attribution.transcribed,
    })),
  };
}

/** Copies each corpus document to `<publicDir>/recipes/` and writes the index beside them. */
export function writeServedCorpus(publicDir, corpus = readCorpus()) {
  const out = join(publicDir, "recipes");
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  for (const { entry } of corpus) {
    if (RESERVED_CORPUS_SLUGS.has(entry.slug))
      die(
        `recipes/${entry.slug}.json would shadow /recipes/index.json or the catalog; choose another slug`,
      );
    copyFileSync(
      join(repo, "recipes", `${entry.slug}.json`),
      join(out, `${entry.slug}.json`),
    );
  }
  writeFileSync(
    join(out, "index.json"),
    `${JSON.stringify(corpusDocumentIndex(corpus), null, 2)}\n`,
  );
  return corpus.length;
}

export function buildIndex(corpus = readCorpus()) {
  // ONE CARD PER RECIPE, not per document. A roaster's product page routinely
  // publishes one bag with three brew methods, and every field below except the
  // payload is a property of the recipe. Reading `recipes[0]` drops the rest
  // silently, and /r would render three where the directory advertised one.
  return corpus.flatMap(({ entry, doc }) => {
    const recipes = doc.recipes ?? [];
    // A product page publishing a bag and no method is a complete transcription.
    // It gets no recipe card, appears in the bean index, and still owes an
    // attribution pair — asserted on the bean, which has no `author`/`based_on`.
    const beans = doc.beans ?? [];
    if (recipes.length === 0) {
      if (beans.length === 0)
        die(`${entry.slug}.json carries neither a recipe nor a bean`);
      beans.forEach((b, i) => {
        if (!b.roaster?.name)
          die(
            `${entry.slug}.json bean ${i} carries no roaster name — a bean-only document must credit who roasted it`,
          );
        if (!b.url)
          die(
            `${entry.slug}.json bean ${i} carries no url — a bean-only document must link its source`,
          );
      });
      warnDense(entry.slug, linkPayload(doc));
      return [];
    }
    const payload = linkPayload(doc);
    // Measured on the WHOLE document, because scoping shrinks a card, not a
    // publication, and this warning is about the publication's size.
    warnDense(entry.slug, payload);

    // Index-aligned with `recipes`. Every corpus document validated above, so
    // every element is an object and `normalize` drops none of them.
    const projected = project(doc).recipes;
    if (projected.length !== recipes.length)
      die(
        `${entry.slug}.json: ${recipes.length} recipes on the wire, ${projected.length} projected`,
      );

    return recipes.map((r, i) => {
      const n = projected[i];
      // Attribution lives in the documents; the catalog holds only what they cannot.
      // Every corpus recipe is a transcription, so both are required of EVERY recipe
      // in the document, not only the first.
      if (!r.author?.name)
        die(
          `${entry.slug}.json recipe ${i} carries no author — corpus recipes are transcriptions and must credit one`,
        );
      if (!r.based_on)
        die(
          `${entry.slug}.json recipe ${i} carries no based_on — corpus recipes must link their source`,
        );
      return {
        // The document's slug — the catalog key, the `?s=` short-link target, and
        // the download filename. Shared by every card the document produces.
        slug: entry.slug,
        // This card's own identity. Identical to the slug while a document holds
        // one recipe; a document holding several appends `#n`, so a card keeps its
        // own address whatever else the document carries.
        id: recipes.length > 1 ? `${entry.slug}#${i + 1}` : entry.slug,
        /** How many recipes the source document carries — 1 for a lone recipe. */
        siblings: recipes.length,
        title: n.title,
        author: partyEntry(n.author),
        method: n.method ?? "other",
        methodLabel: method(n.method),
        coffee: fmt(n.coffee),
        brew: n.isEspresso ? fmt(n.yield) : fmt(n.water),
        ratio: formatRatio(n.ratio, n.ratioDerived),
        temp: fmt(n.waterTemp),
        totalTime: fmtFinish(n),
        stepCount: n.steps.length,
        // What the card's glyph is drawn from: the timed pours where the recipe
        // states them, the bare ratio where it does not.
        curve: pourSeries(n),
        ratioValue: n.ratio,
        ratioDerived: n.ratioDerived,
        // The two weights as numbers, for a glyph drawn to scale. Only where the
        // recipe states a single dose, since a window names no one weight. The brew is
        // the stated water or yield, or what the stated ratio makes of the dose.
        dose: n.coffee?.value ?? null,
        brewAmount:
          (n.isEspresso ? n.yield : n.water)?.value ??
          (n.coffee?.value !== undefined && n.ratio !== null
            ? Math.round(n.coffee.value * n.ratio)
            : null),
        attribution: {
          source_url: r.based_on,
          source_label: entry.attribution.source_label,
          transcribed: entry.attribution.transcribed,
        },
        // THIS CARD'S OWN DOCUMENT, not the publication it came from. Handing over
        // the whole gives a reader recipes they did not ask for. For a single-recipe
        // document the projection is the identity.
        payload: linkPayload(scopeToRecipe(doc, i)),
      };
    });
  });
}

// The bean index is the same corpus projected by bag instead of by brew. Every
// card is derived at build time from beans the transcriptions already carry, so
// the page only renders and the projection is deterministic.

// A bean page is addressed by the bag, not by the document that transcribes it.
// The slug is `<roaster>-<bean>`, and the roaster half is a TABLE because no rule
// folds every registered name right: `fuglen` drops a location, `lightup` closes
// up, `drink-coffee-do-stuff` keeps "coffee" because the brand is the sentence.
// `&` drops rather than becoming "and", matching the gear registry.
const ROASTER_SLUG = {
  "April Coffee Roasters": "april",
  "Black & White Coffee Roasters": "black-white",
  "Cat & Cloud": "cat-cloud",
  "DRINK COFFEE DO STUFF": "drink-coffee-do-stuff",
  "Dak Coffee Roasters": "dak",
  "Dune Coffee Roasters": "dune",
  "Equator Coffees": "equator",
  "FUGLEN COFFEE ROASTERS TOKYO": "fuglen",
  "GLITCH COFFEE & ROASTERS": "glitch",
  "HORIGUCHI COFFEE": "horiguchi",
  "Hydrangea Coffee Roasters": "hydrangea",
  "LIGHT UP COFFEE": "lightup",
  "Linea Caffe": "linea",
  "ONIBUS COFFEE": "onibus",
  "Onyx Coffee Lab": "onyx",
  PHILOCOFFEA: "philocoffea",
  "Saint Frank": "saint-frank",
  "Sightglass Coffee": "sightglass",
  "Stumptown Coffee Roasters": "stumptown",
  "Sweet Bloom Coffee": "sweet-bloom",
  "Tim Wendelboe": "tim-wendelboe",
  "Verve Coffee": "verve",
  サザコーヒー: "saza",
};

const isAscii = (s) => /^[\x20-\x7E]*$/.test(s);

/**
 * The bean half of the slug. A Latin-script name folds; a name in another
 * script cannot (katakana is not a diacritic), so it is taken from the document
 * slug, where the transliteration was already made at transcription time —
 * one answer in the corpus, not two. Unambiguous only while such a bag has
 * exactly one document, which is asserted rather than assumed.
 */
function beanSlugHalf(name, roasterSlug, docSlugs) {
  if (isAscii(name)) return slugify(name);
  if (docSlugs.length !== 1)
    die(
      `bean "${name}": a non-Latin name needs exactly one document to take its ` +
        `slug from, but has ${docSlugs.length} (${docSlugs.join(", ") || "none"})`,
    );
  const prefix = `${roasterSlug}-`;
  if (!docSlugs[0].startsWith(prefix))
    die(
      `bean "${name}": document slug "${docSlugs[0]}" does not start with "${prefix}", ` +
        `so the bean half cannot be read off it`,
    );
  return docSlugs[0].slice(prefix.length);
}

/**
 * The page slug for a bag, or `null` when this roaster has no table entry.
 * Null rather than a throw because this projection must stay total; a missing
 * slug becomes fatal in `buildBeanPages`, the step that would otherwise publish
 * a guess.
 */
export function beanPageSlug(roasterName, beanName, docSlugs = []) {
  const roaster = ROASTER_SLUG[roasterName];
  if (!roaster) return null;
  return `${roaster}-${beanSlugHalf(beanName, roaster, docSlugs)}`;
}

export const beanPagePath = (slug) => `/beans/${slug}/`;

// A page prints a label, never a token. The tables live in the package,
// held equal to the schema there, so this file cannot drift from what a card shows.
const label = (table, token) => vocabularyLabel(table, token);
// Through `normalize`, so a static page and a `BeanCard` render one bag from one
// projection. `normalize` reads a document's collections, so the bean is passed
// in one; nothing else in the envelope reaches it.
const projectBean = (b) => project({ beans: [b] }).beans[0] ?? null;

// What a card renders of a credited party. `role` and `type` are the
// projection's and no page reads them, so they stay out of the served index.
const partyEntry = (p) => ({ name: p.name, ...(p.url ? { url: p.url } : {}) });

// Items join with " + " (a blend reads as a sum) while the facts inside an item
// join with " · ", so the two levels stay distinguishable.
const originsOf = (nb) =>
  (nb?.originItems ?? [])
    .map((it) => originLine(it, defaultLabels))
    .filter(Boolean);
const originOf = (nb) => originsOf(nb).join(" + ");
/** One origin component per line. */
const originList = (lines) =>
  lines.length
    ? `<ul class="origins">${lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>`
    : "";

const roastOf = (nb, withDate) =>
  [
    label(defaultLabels.roastLevels, nb?.roastLevel),
    nb?.roastAgtron !== null && nb?.roastAgtron !== undefined
      ? `Agtron ${nb.roastAgtron}`
      : "",
    withDate ? (nb?.roastDate ?? "") : "",
  ]
    .filter(Boolean)
    .join(" · ");

// A bean with no roaster name or no name has no key, so it contributes no card.
// Cannot happen in the corpus today; the guard keeps the projection total.
const beanKeyOf = (b) =>
  b?.roaster?.name && b?.name
    ? `${slugify(b.roaster.name)}/${slugify(b.name)}`
    : null;

export function buildBeansIndex(corpus = readCorpus()) {
  /** key → { instances: [{ bean, order, transcribed }], recipes: [] } */
  const byKey = new Map();
  const slot = (key) => {
    if (!byKey.has(key))
      byKey.set(key, { key, instances: [], recipes: [], documents: [] });
    return byKey.get(key);
  };
  corpus.forEach(({ entry, doc }, order) => {
    const beans = (doc.beans ?? []).filter((b) => beanKeyOf(b));
    for (const bean of beans) {
      slot(beanKeyOf(bean)).instances.push({
        bean,
        order,
        coffeejson: doc.coffeejson,
        transcribed: entry.attribution?.transcribed ?? "",
      });
      // The UNION of the documents that describe the bag. An extracted bean has no
      // `author`/`based_on` of its own, so without this a bean page credits nobody
      // while its own recipe pages credit their sources.
      slot(beanKeyOf(bean)).documents.push({
        slug: entry.slug,
        source_label: entry.attribution?.source_label ?? "",
        transcribed: entry.attribution?.transcribed ?? "",
        url: bean.url ?? null,
      });
    }

    const titles = project(doc).recipes.map((r) => r.title);
    for (const [i, r] of (doc.recipes ?? []).entries()) {
      // An unresolved `bean_ref` leaves the recipe unlinked — the spec's rule.
      // Guessing puts a recipe under a card its source never associated it with.
      // With no `bean_ref` the association is implicit.
      const targets =
        r.bean_ref !== undefined
          ? beans.filter((b) => b.id === r.bean_ref)
          : beans;
      const member = {
        slug: entry.slug,
        title: titles[i],
        methodLabel: method(r.method),
      };
      for (const bean of targets) slot(beanKeyOf(bean)).recipes.push(member);
    }
  });

  // ONE winning instance, never merged across documents, because merging
  // synthesizes a bag no single source described. Richest first, then newest,
  // then catalog order.
  return [...byKey.values()].map(({ key, instances, recipes, documents }) => {
    const [{ bean: b, coffeejson }] = [...instances].sort(
      (x, y) =>
        Object.keys(y.bean).length - Object.keys(x.bean).length ||
        y.transcribed.localeCompare(x.transcribed) ||
        x.order - y.order,
    );
    // The winning bean re-enveloped VERBATIM. `beans` and `recipes` are
    // independent in the envelope, so this is a complete document, not a fragment,
    // and every byte traces to one published transcription.
    const payload = linkPayload({ coffeejson, beans: [b] });
    warnDense(`bean ${key}`, payload);
    const nb = projectBean(b);
    return {
      key,
      name: nb.name,
      roaster: partyEntry(nb.roaster),
      ...(nb.url ? { url: nb.url } : {}),
      origin: originOf(nb),
      // The same origin, one entry per component, so a blend renders as a list.
      origins: originsOf(nb),
      // And as shares, for the origin strip: what each component is called, and
      // how much of the bag it is where the source says.
      components: (nb?.originItems ?? []).map((it) => ({
        label:
          [it.name, it.country !== null ? regionLabel(it.country) : null]
            .filter(Boolean)
            .join(", ") || "Unnamed",
        share: it.percentage,
        altitude: fmt(it.altitude),
      })),
      process: processLine(nb?.process ?? [], defaultLabels),
      roastLevel: nb?.roastLevel ?? null,
      roast: roastOf(nb, true),
      notes: (nb?.roasterNotes ?? []).join(" · "),
      slug: beanPageSlug(
        b.roaster.name,
        b.name,
        documents.map((d) => d.slug),
      ),
      // Deduped by document: a document naming this bag twice credits it once.
      documents: [...new Map(documents.map((d) => [d.slug, d])).values()],
      recipes,
      payload,
    };
  });
}

/**
 * The publication a card was taken from, for "Get all N" and `?s=<slug>`. Emitted
 * ONLY where it differs from what the cards already carry: for a single-recipe
 * document the projection is the identity, and an entry would duplicate the card.
 */
export function buildDocuments(
  corpus = readCorpus(),
  index = buildIndex(corpus),
) {
  const cardPayloads = new Map();
  for (const e of index)
    if (!cardPayloads.has(e.slug)) cardPayloads.set(e.slug, e.payload);
  const out = {};
  for (const { entry, doc } of corpus) {
    if (!cardPayloads.has(entry.slug)) continue; // bean-only: no cards, nothing to get "all" of
    const whole = linkPayload(doc);
    if (whole !== cardPayloads.get(entry.slug)) out[entry.slug] = whole;
  }
  return out;
}

/** Every corpus document whole, in catalog order, for `/embed/`'s picker. The
 *  page labels them itself, from the same projection the snippet titles with. */
export function buildEmbedDocuments(corpus = readCorpus()) {
  return corpus.map(({ entry, doc }) => ({
    slug: entry.slug,
    payload: linkPayload(doc),
  }));
}

// ONE PAGE PER DOCUMENT, not per recipe. A page is what can be linked, cited and
// canonicalized — what `?s=` resolves and Download hands over. Multi-recipe
// documents render recipes as anchored sections. Rendered STATIC, not hydrated by
// /r, because the document is known at build time and a crawler should not need JS.
//
// One <head> for every generated page. Only the title, description, canonical
// and JSON-LD differ, and a second copy is where an og: tag goes missing on one
// of the two page kinds.
const pageHead = ({
  title,
  description,
  url,
  ld,
  markdown,
  documents = [],
}) => `<head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="theme-color" content="#f4efe7" media="(prefers-color-scheme: light)" />
    <meta name="theme-color" content="#150f0c" media="(prefers-color-scheme: dark)" />
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    <meta property="og:type" content="article" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <link rel="canonical" href="${url}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:image" content="${SITE_URL}/og.png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <link rel="stylesheet" href="/src/styles.css" />${
      markdown
        ? `
    <link rel="alternate" type="text/markdown" href="${markdown}" />`
        : ""
    }${documents
      .map(
        (slug) => `
    <link rel="alternate" type="application/vnd.coffeejson+json" href="${esc(corpusDocumentPath(slug))}" title="CoffeeJSON" />`,
      )
      .join("")}${
      ld?.length
        ? `
    <script type="application/ld+json">${JSON.stringify(
      ld.length === 1 ? ld[0] : ld,
    ).replace(/</g, "\\u003c")}</script>`
        : ""
    }
  </head>`;

export const corpusPagePath = (slug) => `/recipes/${slug}/`;
/** Where the site serves a corpus document's own bytes. */
export const corpusDocumentPath = (slug) => `/recipes/${slug}.json`;
/** Document slugs that produce at least one recipe card, in catalog order. */
export const corpusPageSlugs = (index = buildIndex()) => [
  ...new Set(index.map((e) => e.slug)),
];
export const corpusPageUrls = (index = buildIndex()) =>
  corpusPageSlugs(index).map((s) => `${SITE_URL}${corpusPagePath(s)}`);
/** What the sitemap advertises: the hand-written pages plus every corpus and bean page. */
export const allIndexableUrls = (
  index = buildIndex(),
  beans = buildBeansIndex(),
) => [
  ...indexableUrls(),
  ...docPageUrls(),
  ...corpusPageUrls(index),
  ...beanPageUrls(beans),
];

const factsListOf = (n) => {
  const out =
    fmt(n.coffee) +
    (n.isEspresso
      ? n.yield
        ? ` → ${fmt(n.yield)}`
        : ""
      : n.water
        ? ` → ${fmt(n.water)}`
        : "");
  // Gated on the LABEL, not the token, because the grind scale has no `other` to
  // fall back to. An unrecognized token has no label and must print nothing.
  const grindSize = label(defaultLabels.grindSizes, n.grind?.size);
  return [
    out,
    formatRatio(n.ratio, n.ratioDerived),
    fmt(n.waterTemp),
    fmtFinish(n) ? `${fmtFinish(n)} total` : "",
    grindSize ? `${grindSize} grind` : "",
  ].filter(Boolean);
};
const factsOf = (n) => factsListOf(n).join(" · ");
/** The same facts for the page, each one unbreakable item. */
const figuresHtml = (n) =>
  `<p class="figures">${factsListOf(n)
    .map((f) => `<span>${esc(f)}</span>`)
    .join(" ")}</p>`;

const stepsHtml = (n) =>
  n.steps.length === 0
    ? ""
    : `<ol class="steps">${n.steps
        .map((s, i) => {
          const when = s.atS !== null ? fmtClock(s.atS) : "";
          const to = fmt(s.toWater);
          const body = s.text || label(defaultLabels.stepKinds, s.kind);
          // A list with no timed step has no time column to keep empty.
          const timed = n.steps.some((x) => x.atS !== null);
          return (
            `<li data-step="${i}">${timed ? `<span class="t">${esc(when)}</span>` : ""}<span>${esc(body)}</span>` +
            (to ? `<span class="to muted">${esc(to)}</span>` : "") +
            `</li>`
          );
        })
        .join("")}</ol>`;

// The drawing a recipe gets: its pour curve where it states one, its dose
// against its water where it does not. A recipe stating neither has none.
const curveOf = (n) => {
  const series = pourSeries(n);
  if (series) return curveFigure(series);
  const brew = n.isEspresso ? n.yield : n.water;
  return n.ratio !== null && n.coffee
    ? ratioFigure(n.ratio, fmt(n.coffee), brew ? fmt(brew) : "", n.ratioDerived)
    : "";
};

const beanHtml = (b, page) => {
  if (!b) return "";
  const nb = projectBean(b);
  const roasterName = nb?.roaster?.name ?? "";
  const who = nb?.roaster?.url
    ? `<a href="${esc(nb.roaster.url)}" rel="noopener">${esc(roasterName)}</a>`
    : esc(roasterName);
  const rest = [
    processLine(nb?.process ?? [], defaultLabels),
    roastOf(nb, false),
  ].filter(Boolean);
  return `<section class="card bean-card"><h2>The bag</h2>
    <p><strong>${
      page
        ? `<a href="${esc(page)}">${esc(nb?.name ?? "")}</a>`
        : esc(nb?.name ?? "")
    }</strong>${who ? ` — ${who}` : ""}</p>
    ${originList(originsOf(nb))}
    ${rest.length ? `<p>${roastMark(nb?.roastLevel)} ${esc(rest.join(" · "))}</p>` : ""}
    ${
      (nb?.roasterNotes ?? []).length
        ? `<p class="muted"><em>${esc(nb.roasterNotes.join(" · "))}</em></p>`
        : ""
    }</section>`;
};

/**
 * Assemble a description from whole clauses, most-useful-first, dropping
 * trailing ones past what a result page shows (~155 chars). Never cuts
 * mid-word, because an ellipsis reads as machine output.
 */
const clampClauses = (clauses, max = 155) => {
  let out = "";
  for (const c of clauses.filter(Boolean)) {
    const next = out ? `${out} ${c}` : c;
    if (next.length > max) break;
    out = next;
  }
  return out;
};

/** The page title and meta description for a document. */
export function corpusPageMeta(entry, doc) {
  const recipes = doc.recipes ?? [];
  const projected = project(doc).recipes;
  const bean = project(doc).beans[0];
  const label = entry.attribution.source_label;
  if (recipes.length === 1) {
    const n = projected[0];
    const facts = factsOf(n);
    return {
      title: `${n.title} — CoffeeJSON`,
      description: clampClauses([
        `${n.title}, by ${n.author?.name ?? ""}.`,
        facts ? `${facts}.` : "",
        `Transcribed from ${label}.`,
      ]),
    };
  }
  // Titled for the subject — the bag where there is one, the source otherwise —
  // never for whichever recipe happened to be authored first.
  const subject = bean
    ? `${bean.roaster?.name ? `${bean.roaster.name} ` : ""}${bean.name}`
    : label;
  const methods = [...new Set(projected.map((n) => method(n.method)))].join(
    ", ",
  );
  return {
    title: `${subject} — ${recipes.length} brew methods — CoffeeJSON`,
    description: clampClauses([
      `${recipes.length} brew methods for ${subject}: ${methods}.`,
      `One open CoffeeJSON document, transcribed from ${label}.`,
    ]),
  };
}

/** The page of the bag this document describes, where the build writes one. */
const beanPageOf = (beans, docSlug, bean) => {
  const key = beanKeyOf(bean);
  const page = beans.find(
    (b) =>
      b.key === key && b.slug && b.documents.some((d) => d.slug === docSlug),
  );
  return page ? beanPagePath(page.slug) : null;
};

const languageNames = new Intl.DisplayNames(["en"], { type: "language" });
const languageName = (tag) => {
  try {
    return languageNames.of(tag) ?? tag;
  } catch {
    return tag;
  }
};

// The text as the document states it, where the page shows a translation: the
// figures follow this language, and what it says of them is nowhere else.
const originalHtml = (stated, shown) => {
  if (stated.lang === null || stated.lang === shown.lang) return "";
  const steps = stated.steps.filter((s) => s.text);
  return `<details class="original">
      <summary>The text as published, in ${esc(languageName(stated.lang))}</summary>
      <div lang="${esc(stated.lang)}">
      <p><strong>${esc(stated.title)}</strong></p>
      ${stated.description ? `<p>${esc(stated.description)}</p>` : ""}
      ${steps.length ? `<ol>${steps.map((s) => `<li>${esc(s.text)}</li>`).join("")}</ol>` : ""}
      ${stated.notes ? `<p>${esc(stated.notes)}</p>` : ""}
      </div></details>`;
};

export function buildCorpusPage(entry, doc, beans = []) {
  const url = `${SITE_URL}${corpusPagePath(entry.slug)}`;
  const { title, description } = corpusPageMeta(entry, doc);
  const recipes = doc.recipes ?? [];
  const projected = project(doc).recipes;
  const stated = normalize(doc).recipes;
  const multi = recipes.length > 1;
  // The WHOLE publication. A card's payload is a scoped projection and would
  // share only the first recipe of a multi-recipe page.
  const payload = linkPayload(doc);
  const ld = recipes
    .map((_, i) =>
      recipeJsonLd(doc, i, {
        ...IN_ENGLISH,
        url: multi ? `${url}#recipe-${i + 1}` : url,
      }),
    )
    .filter(Boolean);

  // The whole publication's share, in the one place a page has for it. A
  // single-recipe page has no other, so it sits beside the recipe; a page of
  // several keeps it under them all.
  const wholeSlot = `<div data-share-slot data-payload="${esc(payload)}" data-file="${esc(entry.slug)}"
        data-slug="${esc(entry.slug)}"${multi ? ` data-label="Take the whole publication — all ${recipes.length} brews"` : ""}></div>
      <p class="muted"><a href="${esc(corpusDocumentPath(entry.slug))}" type="application/vnd.coffeejson+json">This document as JSON</a></p>`;

  const sections = recipes
    .map((_, i) => {
      const n = projected[i];
      const microns = n.grind?.micronsApprox;
      const schedule = `${curveOf(n)}${stepsHtml(n)}`;
      return `
    <section class="recipe${schedule ? "" : " recipe--plain"}"${multi ? ` id="recipe-${i + 1}"` : ""}>
      ${multi ? `<h2>${esc(n.title)}</h2>` : ""}
      <div class="recipe-top">
      <p class="muted">${esc(n.author?.name ?? "")} · ${esc(method(n.method))}${
        // A gear reference with no label or brand falls back to its id, which for
        // a plain french press IS the method name. Name the brewer only when it
        // says something the method did not.
        n.brewerLabel &&
        n.brewerLabel.toLowerCase() !== methodLabel(n.method).toLowerCase()
          ? ` · ${esc(n.brewerLabel)}`
          : ""
      }</p>
      ${figuresHtml(n)}
      ${n.author?.url === "https://onyxcoffeelab.com" && microns ? `<p><a href="https://onyxcoffeelab.com/pages/grind-size-calculator?um=${microns}">Onyx grind calculator for ≈${microns} µm</a></p>` : ""}
      ${n.description ? `<p>${esc(n.description)}</p>` : ""}
      ${
        multi
          ? `<div data-share-slot data-payload="${esc(linkPayload(scopeToRecipe(doc, i)))}"
        data-file="${esc(entry.slug)}-${i + 1}" data-slug="${esc(entry.slug)}" data-i="${i + 1}"
        data-label="Take this brew${(doc.beans ?? []).length ? " and the bag" : " on its own"}"></div>`
          : wholeSlot
      }
      </div>
      ${schedule ? `<div class="recipe-main">${schedule}</div>` : ""}
      <div class="recipe-notes">
      ${n.notes ? `<p class="muted">${esc(n.notes)}</p>` : ""}
      ${originalHtml(stated[i], n)}
      <p class="attribution">Transcribed from
        <a href="${esc(n.basedOn)}" rel="noopener">${esc(entry.attribution.source_label)}</a>
        on ${esc(entry.attribution.transcribed)}</p>
      </div>
    </section>`;
    })
    .join("");

  const author = projected[0].author?.name ?? "";
  const methodId = projected[0].method ?? "other";
  const related = `<nav class="row" aria-label="Related">
      <a href="/recipes/?author=${encodeURIComponent(slugify(author))}">More from ${esc(author)}</a>
      <a href="/recipes/?method=${encodeURIComponent(methodId)}">More ${esc(
        method(methodId).toLowerCase(),
      )}</a>
      <a href="/recipes/">All recipes</a>
    </nav>`;

  return `<!doctype html>
<html lang="${esc(projected[0].lang ?? "en")}">
  ${pageHead({ title, description, url, ld, documents: [entry.slug] })}
  <body>
    <main id="app" data-slug="${esc(entry.slug)}">
      ${siteHeader(`/recipes/${entry.slug}/`)}
      <div class="page-title${multi ? " page-title--kicker" : ""}">
      <h1>${esc(multi ? corpusPageMeta(entry, doc).title.replace(/ — CoffeeJSON$/, "") : projected[0].title)}</h1>
      </div>
      ${sections}
      ${multi ? wholeSlot : ""}
      ${beanHtml(doc.beans?.[0], beanPageOf(beans, entry.slug, doc.beans?.[0]))}
      ${related}
      ${siteFooter(LICENSE_CORPUS, QUOTED_PROSE, CORRECTIONS)}
    </main>
    <script type="module" src="/src/pages/corpus.ts"></script>
    <script type="module" src="/src/lib/analytics.ts"></script>
  </body>
</html>
`;
}

/**
 * One page per bean identity — the bag, not the transcription of it. Its JSON-LD
 * is a schema.org `Product` with no `offers`: the page already names the roaster's
 * listing under Sources, and the node says the same to a machine (`sameAs`),
 * asserting no sale at any price — the price lives on the listing.
 */
export function buildBeanPage(bean, index = []) {
  // A brew listed here is drawn the way the directory draws it, to the same
  // scale, so the two never disagree about what a recipe looks like.
  const scale = index.length ? corpusScale(index) : {};
  const glyphOf = (r) => {
    const e = index.find((x) => x.slug === r.slug && x.title === r.title);
    return e ? recipeGlyph(e, scale) : "";
  };
  const url = `${SITE_URL}${beanPagePath(bean.slug)}`;
  // Decoded from the card's own payload rather than carried beside it: the index
  // ships to the browser, and a second copy of every bean would ship with it.
  const decoded = decodePayload(bean.payload);
  // This build encoded that payload itself, so a decode failure means the
  // encoder broke — not that this bag is unusual. Failing open
  // would ship every bean page with no structured data on a green build.
  if (!decoded.ok) {
    const { kind, detail } = decoded.error;
    die(
      `bean "${bean.slug}": its own payload does not decode (${kind}${detail ? `: ${detail}` : ""}) — the page would ship with no JSON-LD`,
    );
  }
  const ld = [beanJsonLd(decoded.document, 0, { ...IN_ENGLISH, url })].filter(
    Boolean,
  );
  const roasterName = bean.roaster?.name ?? "";
  const title = `${bean.name} — ${roasterName} — CoffeeJSON`;
  const description = [bean.name, roasterName, bean.origin, bean.notes]
    .filter(Boolean)
    .join(" · ")
    .slice(0, 300);
  const who = bean.roaster?.url
    ? `<a href="${esc(bean.roaster.url)}" rel="noopener">${esc(roasterName)}</a>`
    : esc(roasterName);

  const fact = (k, html) =>
    html ? `<div class="spec-row"><dt>${k}</dt><dd>${html}</dd></div>` : "";
  const facts = [
    fact("Origin", originList(bean.origins)),
    fact("Process", esc(bean.process)),
    fact(
      "Roast",
      bean.roast ? `${roastMark(bean.roastLevel)} ${esc(bean.roast)}` : "",
    ),
    fact("Roaster's notes", esc(bean.notes)),
  ].join("");

  // Grouped by the document that states them, so a reader sees WHICH publication
  // said what rather than a flat list that merges two sources.
  const byDoc = new Map();
  for (const r of bean.recipes)
    byDoc.set(r.slug, [...(byDoc.get(r.slug) ?? []), r]);
  const brews = byDoc.size
    ? `<h2>Brewed with it</h2><ul class="bean-recipes">${[...byDoc]
        .map(([slug, rs]) =>
          rs
            .map(
              (r) =>
                `<li><span class="row-glyph">${glyphOf(r)}</span><a href="${esc(corpusPagePath(slug))}">${esc(r.title)}</a>
          <span class="muted">${esc(r.methodLabel)}</span></li>`,
            )
            .join(""),
        )
        .join("")}</ul>`
    : `<p class="muted">No transcribed recipe names this bag yet — the sources that
       describe it publish the coffee without a brew method.</p>`;

  // An extracted bean has no `author`/`based_on` of its own, so the union of every
  // document describing the bag is the only place its provenance can come from.
  const sources = `<h2>Sources</h2><ul class="bean-sources">${bean.documents
    .map(
      (d) => `
    <li>${
      d.url
        ? `<a href="${esc(d.url)}" rel="noopener">${esc(d.source_label)}</a>`
        : esc(d.source_label)
    }
      <span class="muted">transcribed ${esc(d.transcribed)}</span>
      ${byDoc.has(d.slug) ? ` · <a href="${esc(corpusPagePath(d.slug))}">recipes</a>` : ""}
      · <a href="${esc(corpusDocumentPath(d.slug))}" type="application/vnd.coffeejson+json">JSON</a></li>`,
    )
    .join("")}</ul>`;

  return `<!doctype html>
<html lang="en">
  ${pageHead({ title, description, url, ld, documents: bean.documents.map((d) => d.slug) })}
  <body>
    <main id="app" data-bean="${esc(bean.slug)}">
      ${siteHeader(beanPagePath(bean.slug))}
      <h1>${esc(bean.name)}</h1>
      <p class="muted">${who}</p>
      <div class="bag">
        <div class="bag-main">
          ${originStrip(bean.components)}
          ${brews}
        </div>
        ${facts ? `<dl class="spec">${facts}</dl>` : ""}
      </div>
      <div data-share-slot data-payload="${esc(bean.payload)}" data-file="${esc(bean.slug)}"
        data-label="Take the bag"></div>
      ${sources}
      <nav class="row" aria-label="Related">
        <a href="/beans/?roaster=${encodeURIComponent(slugify(roasterName))}">More from ${esc(roasterName)}</a>
        <a href="/beans/">All bags</a>
        <a href="/recipes/">All recipes</a>
      </nav>
      ${siteFooter(LICENSE_CORPUS, QUOTED_PROSE, CORRECTIONS)}
    </main>
    <script type="module" src="/src/pages/corpus.ts"></script>
    <script type="module" src="/src/lib/analytics.ts"></script>
  </body>
</html>
`;
}

export const beanPageSlugs = (beans = buildBeansIndex()) =>
  beans.map((b) => b.slug);
export const beanPageUrls = (beans = buildBeansIndex()) =>
  beanPageSlugs(beans).map((s) => `${SITE_URL}${beanPagePath(s)}`);

export function buildBeanPages(beans = buildBeansIndex(), index = []) {
  // Checked at BUILD time rather than trusted. The gear registry's "curation
  // catches them at registration" does not apply, because nobody registers a bag.
  const seen = new Map();
  for (const b of beans) {
    if (!b.slug)
      die(
        `roaster "${b.roaster?.name}" has no slug (bag "${b.name}"). Add it to ` +
          `ROASTER_SLUG in gen.mjs — the name is not derivable from itself, ` +
          `which is the whole reason the table exists.`,
      );
    if (seen.has(b.slug))
      die(
        `bean slug collision: "${b.slug}" is claimed by both ${seen.get(b.slug)} and ${b.key}`,
      );
    seen.set(b.slug, b.key);
  }
  return beans.map((b) => ({
    slug: b.slug,
    path: beanPagePath(b.slug),
    html: buildBeanPage(b, index),
  }));
}

/** Every corpus page, keyed by the directory it is written to. */
export function buildCorpusPages(
  corpus = readCorpus(),
  index = buildIndex(corpus),
  beans = buildBeansIndex(corpus),
) {
  // A bean-only document has no card, so it gets no page.
  const carded = new Set(index.map((e) => e.slug));
  return corpus
    .filter(({ entry }) => carded.has(entry.slug))
    .map(({ entry, doc }) => ({
      slug: entry.slug,
      path: corpusPagePath(entry.slug),
      html: buildCorpusPage(entry, doc, beans),
    }));
}

// ONE PAGE PER SERVED DOC, rendered here at build time so the page reaches a
// reader that runs no JavaScript and marked never ships to the browser. Each
// page lives at its markdown path without `.md`, so a citation of the markdown
// and of the page differ only in that suffix, and both carry the same anchors.
const DOCS_INDEX = [
  "CoffeeJSON documentation",
  "docs/README.md",
  "The specification, the transport binding, and the guides that apply them",
];
const DOC_ENTRIES = [...SPEC_DOCS, ...GUIDE_DOCS, DOCS_INDEX];
const plain = (md) => md.replace(/`/g, "");

function docMarked(docPath) {
  return new Marked({
    gfm: true,
    renderer: {
      heading({ tokens, depth, text }) {
        return `<h${depth} id="${esc(slug(text))}">${this.parser.parseInline(tokens)}</h${depth}>\n`;
      },
      link({ href, title, tokens }) {
        const url = docLinkUrl(href, docPath, { page: true }) ?? href;
        const offsite = /^https?:/i.test(url) && !url.startsWith(SITE_URL);
        return `<a href="${esc(url)}"${title ? ` title="${esc(title)}"` : ""}${offsite ? ' rel="noopener"' : ""}>${this.parser.parseInline(tokens)}</a>`;
      },
    },
  });
}

export { anchorsOf };

/** The rendered body of one served doc, with GitHub's heading ids. */
export const renderDoc = (docPath, markdown) =>
  docMarked(docPath).parse(markdown);

const docFooter = () => siteFooter(LICENSE_CORPUS);

const docShell = ({
  title,
  description,
  path,
  markdown,
  body,
}) => `<!doctype html>
<html lang="en">
  ${pageHead({ title, description, url: `${SITE_URL}${path}`, markdown })}
  <body>
    <main id="app">
      ${siteHeader(path)}
      ${body}
      ${docFooter()}
    </main>
    <script type="module" src="/src/lib/analytics.ts"></script>
  </body>
</html>
`;

export function buildDocPage(docPath, markdown) {
  const entry = DOC_ENTRIES.find(([, p]) => p === docPath);
  if (!entry) die(`${docPath} is not a served doc`);
  const [title, , description] = entry;
  const path = docPagePath(docPath);
  const chapter = SPEC_DOCS.findIndex(([, p]) => p === docPath);
  const step = (i, rel) => {
    const d = SPEC_DOCS[i];
    return d
      ? `<a href="${docPagePath(d[1])}" rel="${rel}">${rel === "prev" ? "Previous" : "Next"}: ${esc(d[0])}</a>`
      : "";
  };
  const related = [
    chapter === -1 ? "" : step(chapter - 1, "prev"),
    chapter === -1 ? "" : step(chapter + 1, "next"),
    `<a href="${SPEC_INDEX_PATH}">Specification</a>`,
    `<a href="/docs/">All documentation</a>`,
    `<a href="/${docPath}">This page as markdown</a>`,
  ].filter(Boolean);
  return docShell({
    title:
      docPath === "docs/README.md"
        ? title
        : `${title} — CoffeeJSON${chapter === -1 ? "" : " specification"}`,
    description: plain(description),
    path,
    markdown: `${SITE_URL}/${docPath}`,
    body: `<article class="doc">${renderDoc(docPath, markdown)}</article>
      <nav class="row doc-nav" aria-label="Documentation">${related.join("")}</nav>`,
  });
}

/** `/docs/spec/` — the chapters in reading order, then the guides beside them. */
export function buildSpecIndexPage() {
  const inline = new Marked({ gfm: true });
  const item = ([t, p, d]) =>
    `<li><a href="${docPagePath(p)}">${esc(t)}</a> — ${inline.parseInline(d)}</li>`;
  const releases = frozenTags(repo).map(versionOf);
  const release = (version) =>
    `<li>${version}: ${readdirSync(join(repo, "spec", version))
      .filter((f) => /\.(json|md)$/.test(f))
      .sort()
      .map((f) => `<a href="/spec/${version}/${esc(f)}">${esc(f)}</a>`)
      .join(", ")}</li>`;
  const released =
    releases.length === 0
      ? ""
      : `<h2 id="released-versions">Released versions</h2>
      <p>Each release from 1.2.0 on is frozen: both schemas, the chapters, and the transport page.</p>
      <ul>${releases.map(release).join("")}</ul>`;
  return docShell({
    title: "Specification — CoffeeJSON",
    description:
      "The CoffeeJSON specification, chapter by chapter: the envelope, Recipe, Bean, Tasting, the vocabularies, and versioning and conformance.",
    path: SPEC_INDEX_PATH,
    body: `<article class="doc">
      <h1>Specification</h1>
      <p class="lede">The normative prose, in reading order. Where the JSON Schema
        or an example disagrees with it, the prose wins.</p>
      <ol>${SPEC_DOCS.map(item).join("")}</ol>
      <h2>Beside the specification</h2>
      <ul>${GUIDE_DOCS.map(item).join("")}</ul>
      ${released}
      <p>Every page here is also served as markdown at the same path with
        <code>.md</code>, and the whole set as one file at
        <a href="/llms-full.txt">/llms-full.txt</a>. The machine-readable schema
        is at <a href="/schema/1.0">/schema/1.0</a>.</p>
    </article>
      <nav class="row doc-nav" aria-label="Documentation"><a href="/docs/">All documentation</a></nav>`,
  });
}

/** Every doc page: the served docs, then the spec index. */
export function buildDocPages(
  read = (p) => readFileSync(join(repo, p), "utf8"),
) {
  const pages = DOC_ENTRIES.map(([, p]) => {
    const md = read(p);
    const html = buildDocPage(p, md);
    // A cited fragment that the page lacks is a dead link nobody sees, so the
    // build refuses one rather than shipping it.
    for (const a of anchorsOf(md))
      if (!html.includes(` id="${a}"`))
        die(`${p}: heading #${a} has no id on its page`);
    return { path: docPagePath(p), source: p, html };
  });
  return [
    ...pages,
    { path: SPEC_INDEX_PATH, source: null, html: buildSpecIndexPage() },
  ];
}

export const docPageUrls = () =>
  [...DOC_ENTRIES.map(([, p]) => docPagePath(p)), SPEC_INDEX_PATH].map(
    (p) => `${SITE_URL}${p}`,
  );

/** The newest dated section of the gear changelog, for the /registries/ page. */
export function newestGearChanges(markdown) {
  const [, date = "", body = ""] =
    markdown.match(/^## (\d{4}-\d{2}-\d{2})\n([\s\S]*?)(?=^## |(?![\s\S]))/m) ??
    [];
  if (!date) throw new Error("registries/CHANGELOG.md has no dated section");
  return { date, html: new Marked({ gfm: true }).parse(body.trim()) };
}

const isMain =
  process.argv[1] &&
  fileURLToPath(new URL(process.argv[1], "file://")) ===
    fileURLToPath(import.meta.url);
if (isMain) {
  // First, so that a build that stops anywhere leaves no release to publish.
  rmSync(join(site, "public/spec"), { recursive: true, force: true });
  rmSync(join(site, "public/schema"), { recursive: true, force: true });
  await (async () => {
    const index = buildIndex();
    mkdirSync(join(site, "src/generated"), { recursive: true });
    writeFileSync(
      join(site, "src/generated/recipes-index.json"),
      JSON.stringify(index, null, 2),
    );
    console.log(`gen: recipes-index.json — ${index.length} recipes`);

    const documents = buildDocuments();
    writeFileSync(
      join(site, "src/generated/documents-index.json"),
      JSON.stringify(documents, null, 2),
    );
    console.log(
      `gen: documents-index.json — ${Object.keys(documents).length} publications a card does not already carry whole`,
    );

    const embedDocuments = buildEmbedDocuments();
    writeFileSync(
      join(site, "src/generated/embed-documents.json"),
      JSON.stringify(embedDocuments, null, 2),
    );
    console.log(
      `gen: embed-documents.json — ${embedDocuments.length} documents for the embed picker`,
    );

    const beans = buildBeansIndex();
    writeFileSync(
      join(site, "src/generated/beans-index.json"),
      JSON.stringify(beans, null, 2),
    );
    console.log(
      `gen: beans-index.json — ${beans.length} beans from ` +
        `${beans.reduce((n, b) => n + b.recipes.length, 0)} recipe links`,
    );

    const gearChanges = newestGearChanges(
      readFileSync(join(repo, "registries", "CHANGELOG.md"), "utf8"),
    );
    writeFileSync(
      join(site, "src/generated/gear-changes.json"),
      `${JSON.stringify(gearChanges, null, 2)}\n`,
    );
    console.log(`gen: gear-changes.json — the section for ${gearChanges.date}`);

    // The counts get their own file. The landing page renders none of the
    // corpus, and importing the two indexes for a `.length` costs it a third of a
    // megabyte that vite then modulepreloads. Derived so the numbers cannot
    // disagree with the pages they link to.
    const counts = {
      recipes: index.length,
      beans: beans.length,
      roasters: new Set(beans.map((b) => b.roaster?.name).filter(Boolean)).size,
    };
    writeFileSync(
      join(site, "src/generated/corpus-counts.json"),
      `${JSON.stringify(counts, null, 2)}\n`,
    );
    console.log(
      `gen: corpus-counts.json — ${counts.recipes} recipes · ` +
        `${counts.beans} beans · ${counts.roasters} roasters`,
    );

    // The landing page plays one corpus document back from its own bytes: the
    // file as committed, its payload, and where it lives on this site.
    const heroText = readFileSync(
      join(repo, "recipes", `${HERO_SLUG}.json`),
      "utf8",
    );
    writeFileSync(
      join(site, "src/generated/hero-document.json"),
      `${JSON.stringify(
        {
          slug: HERO_SLUG,
          text: heroText.trimEnd(),
          payload: linkPayload(JSON.parse(heroText)),
        },
        null,
        2,
      )}\n`,
    );
    console.log(`gen: hero-document.json — ${HERO_SLUG}`);

    // What an implementation is checked against, as data: each fixture and each
    // scan vector by name and by what it expects. The implementations page
    // draws these, so its picture of the corpus cannot be out of date.
    const fixtureNames = (dir) =>
      readdirSync(join(repo, "fixtures", dir))
        .filter((f) => f.endsWith(".json"))
        .map((f) => basename(f, ".json"))
        .sort();
    const vectors = JSON.parse(
      readFileSync(join(repo, "fixtures/transport/scan-vectors.json"), "utf8"),
    ).vectors;
    const conformance = {
      valid: fixtureNames("valid"),
      invalid: fixtureNames("invalid"),
      scan: vectors.map((v) => ({
        name: v.name,
        accepts: v.expect === "document",
      })),
    };
    writeFileSync(
      join(site, "src/generated/conformance.json"),
      `${JSON.stringify(conformance, null, 2)}\n`,
    );
    console.log(
      `gen: conformance.json — ${conformance.valid.length} valid · ` +
        `${conformance.invalid.length} invalid · ${conformance.scan.length} scan vectors`,
    );

    // Schema at its $id path — exact bytes, plus a convenience alias. The
    // authoring (strict) variant is what a GENERATING consumer wants: it rejects
    // unknown keys apart from the reserved `ext`, so a typo fails loudly instead
    // of being ignored by the open runtime schema.
    mkdirSync(join(site, "public/schema/authoring"), { recursive: true });
    let tags = [];
    let why = "";
    try {
      tags = formatTags(repo);
    } catch (err) {
      why = ` (${err.message.split("\n")[0]})`;
    }
    // `/schema/1.0` names the major line, so a later major's tag is not its source.
    const newest = tags.find((tag) => tag.startsWith("1."));
    if (newest === undefined)
      die(
        `no format tag in this checkout: fetch the tags and the full history${why}`,
      );
    // The deploy runs no harness, so a release that changed stops the build here.
    const broken = releaseFindings(repo);
    if (broken.length > 0) die(broken.join("\n"));
    // From the newest format tag and not from the tree, which carries changes
    // that no release has made yet.
    const released = readAtTag(repo, newest);
    const schemaBytes = released.read("docs/schema/coffeejson-1.0.schema.json");
    writeFileSync(join(site, "public/schema/1.0"), schemaBytes);
    writeFileSync(
      join(site, "public/schema/coffeejson-1.0.schema.json"),
      schemaBytes,
    );
    const authoringBytes = released.read(
      "docs/schema/coffeejson-1.0.authoring.schema.json",
    );
    writeFileSync(join(site, "public/schema/authoring/1.0"), authoringBytes);
    writeFileSync(
      join(site, "public/schema/coffeejson-1.0.authoring.schema.json"),
      authoringBytes,
    );
    console.log(
      `gen: schema at tag ${newest} → public/schema/1.0 + /schema/authoring/1.0 (+ aliases)`,
    );

    // A cut whose tag has not been pushed is not a release, and is not served.
    const releases = frozenTags(repo).map(versionOf);
    for (const [path, bytes] of frozenTree(repo)) {
      if (!releases.includes(dirname(path))) continue;
      const out = join(site, "public/spec", path);
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, bytes);
    }
    console.log(`gen: spec/ → public/spec/ (${releases.length} releases)`);

    // Every schema must resolve at the address it claims. A `$id` beneath a path
    // that is itself a file can never exist, and one that 404s sends a consumer
    // to a URL that never answers.
    const servedSchemas = [
      "schema/1.0",
      "schema/authoring/1.0",
      ...releases.flatMap((version) => [
        `spec/${version}/schema.json`,
        `spec/${version}/authoring.schema.json`,
      ]),
    ];
    for (const path of servedSchemas) {
      const { $id: id } = JSON.parse(
        readFileSync(join(site, "public", path), "utf8"),
      );
      if (id !== `${SITE_URL}/${path}`) die(`/${path} carries the $id ${id}`);
    }
    console.log(
      `gen: verified ${servedSchemas.length} schemas are served at their $id`,
    );

    // REPLACED, not written over. A slug that stops existing leaves a directory
    // vite discovers as an MPA input, publishing a page for a document the corpus
    // no longer has. Only directories go; each hand-written hub is tracked.
    const sweepGenerated = (dir) => {
      if (!existsSync(join(site, dir))) return [];
      const gone = readdirSync(join(site, dir), { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name);
      for (const name of gone)
        rmSync(join(site, dir, name), { recursive: true, force: true });
      return gone;
    };
    sweepGenerated("recipes");
    sweepGenerated("beans");

    // One page per corpus document, written into the source tree because vite's
    // MPA input needs real files. Gitignored — `pnpm gen` is their only author.
    const pages = buildCorpusPages(undefined, index, beans);
    for (const p of pages) {
      mkdirSync(join(site, "recipes", p.slug), { recursive: true });
      writeFileSync(join(site, "recipes", p.slug, "index.html"), p.html);
    }
    console.log(
      `gen: corpus pages — ${pages.length} documents → /recipes/<slug>/`,
    );

    // Written into the source tree like the corpus pages, and for the same reason.
    const beanPages = buildBeanPages(beans, index);
    for (const p of beanPages) {
      mkdirSync(join(site, "beans", p.slug), { recursive: true });
      writeFileSync(join(site, "beans", p.slug, "index.html"), p.html);
    }
    console.log(
      `gen: bean pages — ${beanPages.length} identities → /beans/<slug>/`,
    );

    // The doc pages are all generated, index included, so the whole tree goes.
    rmSync(join(site, "docs"), { recursive: true, force: true });
    const docPages = buildDocPages();
    for (const p of docPages) {
      const dir = join(site, p.path);
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, "index.html"), p.html);
    }
    console.log(`gen: doc pages — ${docPages.length} pages → /docs/…/`);

    const all = allIndexableUrls(index, beans);
    const lastmods = sitemapLastmods(pageSources(index, beans));
    writeFileSync(
      join(site, "public/sitemap.xml"),
      buildSitemap(all, lastmods),
    );
    console.log(
      `gen: sitemap.xml — ${all.length} URLs ` +
        `(${INDEXABLE_PATHS.length} hand-written + ${docPages.length} doc + ` +
        `${corpusPageSlugs(index).length} corpus + ${beanPages.length} bean), ` +
        `${lastmods.size} with <lastmod>`,
    );
    if (lastmods.size < all.length)
      console.warn(
        `gen: WARN ${all.length - lastmods.size} sitemap URLs have no <lastmod> ` +
          "(a shallow clone or uncommitted sources)",
      );

    // The curated data behind 06-vocabularies' open registries, served from the
    // canonical host so adopters sync the same slugs the seed tables illustrate.
    mkdirSync(join(site, "public/registries"), { recursive: true });
    for (const f of [
      "gear.json",
      "varietals.json",
      "addition-types.json",
      "producer-roles.json",
      "implementations.json",
      "CHANGELOG.md",
    ])
      writeFileSync(
        join(site, "public/registries", f),
        readFileSync(join(repo, "registries", f)),
      );
    console.log(
      "gen: registries → public/registries/ (gear, varietals, addition types, producer roles, implementations, the gear changelog)",
    );

    writeServedCorpus(join(site, "public"));
    console.log(
      "gen: recipes → public/recipes/ (each corpus document as committed, and index.json)",
    );

    writeServedMarkdown(join(site, "public"));
    console.log(
      `gen: spec markdown → public/docs/ (${SERVED_MD.length} files, links rewritten for the site root)`,
    );

    // llms.txt + llms-full.txt — both derived, so neither can go stale against the spec.
    writeFileSync(join(site, "public/llms.txt"), buildLlmsTxt());
    const full = buildLlmsFullTxt();
    writeFileSync(join(site, "public/llms-full.txt"), full);
    console.log(
      `gen: llms.txt + llms-full.txt (${Math.round(full.length / 1024)} KB)`,
    );

    // `/agents.md` — the same guide `/agents/` renders, for an agent that fetches
    // rather than renders. Derived for the same reason: two hand-kept copies of
    // one guide diverge.
    writeFileSync(join(site, "public/agents.md"), buildAgentsMd());
    console.log("gen: agents.md → public/agents.md");

    // Demo QR — Tetsu Kasuya 4:6, the full scan → render → brew-along path.
    const QRCode = (await import("qrcode")).default;
    const tetsu = index.find((e) => e.slug === "tetsu-kasuya-4-6-basic");
    if (!tetsu) die("demo QR: tetsu-kasuya-4-6-basic missing from the corpus");
    const demo = demoUrl(tetsu.payload);
    if (demo.length > DENSE_URL)
      die(`demo QR URL is ${demo.length} bytes — trim the document`);
    mkdirSync(join(site, "public/demo"), { recursive: true });
    writeFileSync(
      join(site, "public/demo/tetsu-kasuya-4-6.svg"),
      await QRCode.toString(demo, {
        type: "svg",
        errorCorrectionLevel: "M",
        margin: 2,
      }),
    );
    await QRCode.toFile(join(site, "public/demo/tetsu-kasuya-4-6.png"), demo, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 640,
    });
    console.log(`gen: demo QR (${demo.length}-byte URL) → public/demo/`);
    reportDense();
  })();
}
