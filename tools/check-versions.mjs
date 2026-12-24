#!/usr/bin/env node
// Every statement of the format's version that a minor release moves, checked
// against the newest released heading in CHANGELOG.md.
//
//   1. the package's FORMAT_VERSION is that minor;
//   2. each specification chapter names that minor in its opening, and the
//      opening names no other;
//   3. nothing in the scanned files states an earlier released minor, except
//      the lines in ALLOWED, each for the reason beside it.
//
// Pure over injected text, so the harness can prove it catches drift.

/** Every released minor in the changelog, newest first. */
export function releasedMinors(changelog) {
  return [...changelog.matchAll(/^## \[(\d+\.\d+)\]/gm)].map((m) => m[1]);
}

/** The value of `FORMAT_VERSION` in the package's source, or undefined. */
export function formatVersionOf(source) {
  return source.match(/^export const FORMAT_VERSION = "([^"]*)";$/m)?.[1];
}

// A bare decimal is not a version: a recipe's ratio or dose can be 1.2. An
// opening states one as `v1.1`, as a quoted or bold string, or as a document.
const OPENING_VERSION =
  /\bv(\d+\.\d+)\b|\*\*(\d+\.\d+)\.\d+\*\*|"(\d+\.\d+)"|version (\d+\.\d+)\b/g;

/** Findings for one chapter: its opening, up to the first `## `, names the minor and no other. */
export function openingFindings(name, text, current) {
  const end = text.search(/^## /m);
  const opening = end === -1 ? text : text.slice(0, end);
  const stated = [...opening.matchAll(OPENING_VERSION)].map((m) =>
    m.slice(1).find((v) => v !== undefined),
  );
  if (stated.length === 0) return [`${name}: the opening names no version`];
  return stated
    .filter((v) => v !== current)
    .map((v) => `${name}: the opening names ${v}`);
}

/**
 * The lines that may go on stating an earlier released minor, or the current
 * one once it is no longer current. `text` is on the line it names, so an entry
 * whose line is gone is itself a finding.
 */
export const ALLOWED = [
  {
    file: "README.md",
    text: "[CC0 1.0 Universal]",
    reason: "the license's own version, not the format's",
  },
  {
    file: "apps/site/src/lib/footer.mjs",
    text: "CC0 1.0 Universal",
    reason: "the license's own version, not the format's",
  },
  {
    file: "apps/site/src/pages/registries.ts",
    text: "CC0 1.0 Universal",
    reason: "the license's own version, not the format's",
  },
  {
    file: "docs/spec/02-envelope.md",
    text: "A document that uses a member added in 1.1, such as `variant`",
    reason: "says which minor added a member, which no later minor changes",
  },
  {
    file: "docs/spec/02-envelope.md",
    text: 'declares `"1.1"`. A document',
    reason: "the minor that a document using that member declares",
  },
  {
    file: "docs/spec/03-recipe.md",
    text: "The motivating v1.0 case is **ice**",
    reason: "history: the case that motivated the member in the first minor",
  },
  {
    file: "docs/spec/07-versioning.md",
    text: "emits the 1.0 unit beside its preferred one",
    reason: "the contrast the required-unit trap turns on",
  },
  {
    file: "docs/spec/07-versioning.md",
    text: "in the units 1.0 defines",
    reason: "the contrast the required-unit trap turns on",
  },
  {
    file: "docs/spec/07-versioning.md",
    text: "is the one such unit 1.0 itself defines",
    reason: "the contrast the required-unit trap turns on",
  },
  {
    file: "docs/transport.md",
    text: '"coffeejson": "1.0",',
    reason: "the document the URL printed above it carries",
  },
  {
    file: "docs/transport.md",
    text: '"coffeejson": "1.1",',
    reason: "the document the bag-recommended scan vector carries",
  },
  {
    file: "docs/schema/coffeejson-1.0.schema.json",
    text: "validates major version 1 (1.0, 1.1, ...)",
    reason: "names the range the major line covers",
  },
  {
    file: "docs/schema/coffeejson-1.0.authoring.schema.json",
    text: "validates major version 1 (1.0, 1.1, ...)",
    reason: "names the range the major line covers",
  },
  {
    file: "docs/schema/coffeejson-1.0.authoring.schema.json",
    text: "Strict authoring/lint variant of the CoffeeJSON 1.0 schema",
    reason: "the schema's own name, which is its file name",
  },
  {
    file: "fixtures/README.md",
    text: "The 1.0 schema validates major version 1 only",
    reason: "the schema's own name, which is its file name",
  },
  {
    file: "fixtures/README.md",
    text: "`v1.0` (prefixed) is rejected",
    reason: "a malformed marker, not a version of the format",
  },
  {
    file: "docs/spec/05-tasting.md",
    text: "lands near 1.2–1.6",
    reason: "a percentage of dissolved solids, not a version",
  },
  {
    file: "docs/schema/coffeejson-1.0.schema.json",
    text: "lands near 1.2–1.6",
    reason: "a percentage of dissolved solids, not a version",
  },
  {
    file: "docs/schema/coffeejson-1.0.authoring.schema.json",
    text: "lands near 1.2–1.6",
    reason: "a percentage of dissolved solids, not a version",
  },
  {
    file: "packages/core/src/version.ts",
    text: "`1.0` consumer reads a `1.7` document",
    reason: "an example of forward compatibility, true of every minor",
  },
  {
    file: "packages/core/src/element/styles.ts",
    text: "line-height: 1.3;",
    reason: "a line height in the element's stylesheet, not a version",
  },
];

/**
 * Every line of `files` (a map of path to text) that states a minor in
 * `earlier`. A three-part version, a path segment and a file name are not
 * statements of the format's minor.
 */
export function earlierMinorFindings({ files, earlier, allowed = ALLOWED }) {
  const findings = [];
  const pattern =
    earlier.length === 0
      ? null
      : new RegExp(
          `(?<![\\w./-])v?(?:${earlier.map((v) => v.replace(".", "\\.")).join("|")})(?!\\d|\\.\\d)`,
        );
  for (const [file, text] of files) {
    const entries = allowed.filter((a) => a.file === file);
    text.split("\n").forEach((line, i) => {
      if (!pattern?.test(line)) return;
      if (entries.some((a) => line.includes(a.text))) return;
      findings.push(`${file}:${i + 1} states an earlier minor: ${line.trim()}`);
    });
  }
  for (const { file, text } of allowed) {
    if (!(files.get(file) ?? "").includes(text))
      findings.push(`${file}: the allowed line is gone: ${text}`);
  }
  return findings;
}
