#!/usr/bin/env node
// The version bump that the documents need, checked against the bump that the
// changelog headings above the newest released format declare. The released
// fixtures and recipes are read at that format's tag.

import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { schemaCompiler } from "./compile-schema.mjs";
import { formatTags, readAtTag } from "./cut-spec.mjs";
import { buildAuthoringSchema } from "./gen-authoring-schema.mjs";

const BUMPS = ["patch", "minor", "major"];

/** The text above the released version's heading, and the largest bump its headings declare. */
function unreleased(changelog, version) {
  const text = changelog.split(`\n## [${version}]`)[0];
  const [major, minor] = version.split(".").map(Number);
  const bumps = [...text.matchAll(/^## \[(Unreleased|(\d+)\.(\d+))/gm)].map(
    ([, heading, m, n]) => {
      if (heading === "Unreleased") return 1;
      if (Number(m) !== major) return Number(m) > major ? 2 : 0;
      return Number(n) > minor ? 1 : 0;
    },
  );
  return { text, declared: Math.max(0, ...bumps) };
}

/** The vocabularies that 07-versioning.md calls a trap: `basis`, and the unit of each required quantity. */
function trapValues({ $defs }) {
  const { properties } = $defs.recipe;
  const unit = (field) =>
    $defs[properties[field]?.$ref?.split("/").at(-1)]?.properties.unit?.enum;
  return {
    basis: properties.basis?.enum,
    "coffee unit": unit("coffee"),
    "water unit": unit("water"),
    "yield unit": unit("yield"),
  };
}

const WORDING = ["$comment", "deprecated", "description", "examples", "title"];
// Their members are names, so a property called `title` is no wording.
const NAMED = [
  "$defs",
  "definitions",
  "dependencies",
  "dependentRequired",
  "dependentSchemas",
  "patternProperties",
  "properties",
];
/** The schema without its wording. */
export function constraints(schema, under) {
  if (under === "const" || under === "enum") return schema;
  if (Array.isArray(schema)) return schema.map((each) => constraints(each));
  if (schema === null || typeof schema !== "object") return schema;
  return Object.fromEntries(
    Object.entries(schema)
      .filter(([key]) => NAMED.includes(under) || !WORDING.includes(key))
      .map(([key, value]) => [
        key,
        constraints(value, NAMED.includes(under) ? undefined : key),
      ]),
  );
}

// One compiler for every schema, none registered by its `$id`, because each
// schema compared here carries the same one. Kept by its text: the harness asks
// about one released schema a dozen times.
const compiler = schemaCompiler({ addUsedSchema: false });
const compiled = new Map();
const compile = (schema) => {
  const text = JSON.stringify(schema);
  if (!compiled.has(text))
    compiled.set(text, compiler.compile(JSON.parse(text)));
  return compiled.get(text);
};
const closed = (schema) => compile(buildAuthoringSchema(schema));

/** `released` and `now` are trees: a schema, and `valid` and `invalid` as `[name, document]` pairs. */
export function bumpFindings(released, now, changelog) {
  const { text, declared } = unreleased(changelog, released.version);
  const open = { was: compile(released.schema), now: compile(now.schema) };
  const shut = { was: closed(released.schema), now: closed(now.schema) };
  const findings = [];
  const need = (bump, what, names) => {
    if (names.length > 0 && declared < BUMPS.indexOf(bump))
      findings.push(
        `${what}: ${names.join(", ")}, which needs a ${bump}; the changelog declares a ${BUMPS[declared]}`,
      );
  };
  const named = (docs, test) =>
    docs.filter(([, doc]) => test(doc)).map(([name]) => name);

  need(
    "major",
    "today's schema rejects a released document",
    named(released.valid, (doc) => !open.now(doc)),
  );
  need(
    "major",
    "a released document states a member that is gone",
    named(
      released.valid,
      (doc) => open.now(doc) && shut.was(doc) && !shut.now(doc),
    ),
  );
  need(
    "minor",
    "a document states what the released format does not define",
    named(now.valid, (doc) => shut.now(doc) && !shut.was(doc)),
  );
  need(
    "major",
    "a released invalid fixture now passes",
    named(released.invalid, (doc) => open.now(doc)),
  );

  // Not every one the open schema accepted: it ignores a member it does not
  // define, so the invalid fixture of an added field would read as a correction.
  const corrections = named(
    now.invalid,
    (doc) =>
      open.was(doc) &&
      !open.now(doc) &&
      (shut.was(doc) ||
        !shut.was.errors.some((e) => e.keyword === "additionalProperties")),
  );
  need("minor", "an invalid fixture is a correction", corrections);
  const listed = text
    .split(/^##+ /m)
    .filter((section) => section.startsWith("Corrected"))
    .join();
  for (const name of corrections.filter((n) => !listed.includes(`\`${n}\``)))
    findings.push(
      `CHANGELOG.md does not name the correction \`${name}\` under Corrected`,
    );

  const trapsWere = trapValues(released.schema);
  need(
    "major",
    "a vocabulary that a required quantity depends on changed",
    Object.entries(trapValues(now.schema))
      .filter(([name, values]) =>
        (values ?? [undefined]).some((v) => !trapsWere[name]?.includes(v)),
      )
      .map(([name]) => name),
  );

  if (
    findings.length === 0 &&
    !isDeepStrictEqual(constraints(released.schema), constraints(now.schema))
  )
    need("minor", "the schema changed in a way no document shows", [
      "docs/schema",
    ]);
  return findings;
}

function tree(list, read) {
  const json = (path) => JSON.parse(read(path));
  const docs = (dir) =>
    list(dir)
      .filter((f) => f.endsWith(".json") && f !== "catalog.json")
      .map((f) => [basename(f, ".json"), json(`${dir}/${f}`)]);
  // The runtime schema by its form: a major may rename the file.
  const schema = list("docs/schema").find((f) =>
    /^coffeejson-\d+\.\d+\.schema\.json$/.test(f),
  );
  return {
    schema: json(`docs/schema/${schema}`),
    valid: [...docs("fixtures/valid"), ...docs("recipes")],
    invalid: docs("fixtures/invalid"),
  };
}

export const workingTree = (root) =>
  tree(
    (dir) => readdirSync(join(root, dir)),
    (path) => readFileSync(join(root, path), "utf8"),
  );

/** The tree at the newest format tag, with that tag as its `version`. */
export function releasedTree(root) {
  const [version] = formatTags(root);
  if (version === undefined)
    throw new Error(
      "no format tag in this checkout: fetch the tags and the full history",
    );
  const { list, read } = readAtTag(root, version);
  return { version, ...tree(list, read) };
}
