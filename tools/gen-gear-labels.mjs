#!/usr/bin/env node
// The neutral display label for every gear id, generated from registries/gear.json
// into the package that has to render one.
//
// `id` is the wire form (01-overview.md, principle 2: locale-neutral on the wire,
// localized at the edges), so a document with a known id carries no display string
// and a consumer that cannot resolve the id has nothing to show but the slug. Core
// is the reference consumer, so it ships the registry's own neutral labels; a
// consumer with localized strings passes its own map to gearLabel and overrides them.
//
// Aliases resolve to the same label as their canonical id — that is what an alias is.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

export function renderGearLabels(gear) {
  const languages = [
    ...new Set(gear.flatMap((e) => Object.keys(e.names ?? {}))),
  ]
    .filter((lang) => lang !== "en")
    .sort();
  const block = (lang) => {
    const rows = [];
    for (const e of gear) {
      const shown = (lang && e.names?.[lang]?.name) || e.label;
      rows.push([e.id, shown]);
      for (const a of e.aliases ?? []) rows.push([a, shown]);
    }
    rows.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
    const body = rows
      .map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)},`)
      .join("\n");
    return {
      rows,
      text: `  ${JSON.stringify(lang ?? "en")}: Object.freeze(bare({\n${body}\n  })),`,
    };
  };
  const en = block(undefined);
  const blocks = [en, ...languages.map(block)].map((b) => b.text).join("\n");
  const rows = en.rows;

  const out = `// GENERATED from registries/gear.json by tools/gen-gear-labels.mjs — do not edit by hand.
//
// The registry's label for every gear id and alias. \`gearLabel\` resolves a known id
// through this map, because a document that names registered gear carries no display
// string of its own: the id is the wire form and the label is the edge (01-overview.md,
// principle 2).
//
// Keyed by language tag. \`en\` is every entry's \`label\`. Each other block is a tag
// that appears in an entry's \`names\`: the maker's own name in that language where
// the registry has one, else the \`label\` (registries/README.md, Names).

// Both maps below carry a null prototype, like \`UNIT\` in format.ts: a \`lang\` tag and
// a gear \`id\` both arrive off the wire, so a document naming \`constructor\` has to
// miss rather than find the member \`Object.prototype\` supplies.
const bare = <T extends object>(o: T): T => Object.assign(Object.create(null), o);

export const GEAR_LABELS: Readonly<Record<string, Readonly<Record<string, string>>>> = Object.freeze(bare({
${blocks}
}));

/** The registry's labels for a language tag, falling back to \`en\`. The tag is the
 *  CONSUMER's locale, never a document's \`lang\`: the same gear reads the same way
 *  whatever language the document was written in. */
export function gearLabelsFor(lang?: string): Readonly<Record<string, string>> {
  if (typeof lang === "string") {
    const exact = GEAR_LABELS[lang];
    if (exact) return exact;
    // A tag narrows: \`ja-JP\` takes \`ja\` before it takes \`en\`.
    const base = GEAR_LABELS[lang.split("-")[0] ?? ""];
    if (base) return base;
  }
  return GEAR_LABELS["en"]!;
}
`;
  return { out, count: rows.length };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { gear } = JSON.parse(
    readFileSync(join(root, "registries/gear.json"), "utf8"),
  );
  const { out, count } = renderGearLabels(gear);
  writeFileSync(join(root, "packages/core/src/gear-labels.ts"), out);
  console.log(
    `wrote packages/core/src/gear-labels.ts — ${count} ids and aliases`,
  );
}
