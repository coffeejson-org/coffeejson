#!/usr/bin/env node
// The version bump that the documents need, checked against the bump that the
// changelog headings above the newest released format declare. The released
// fixtures and recipes are read at that format's tag.

import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { schemaCompiler } from "./compile-schema.mjs";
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
/** The schema without its wording. A property that shares such a name is a plain object, and stays. */
const constraints = (schema) =>
  JSON.parse(
    JSON.stringify(schema, (key, value) =>
      WORDING.includes(key) &&
      (typeof value !== "object" || Array.isArray(value))
        ? undefined
        : value,
    ),
  );

const compile = (schema) => schemaCompiler().compile(schema);
// A stub, because an entry in the gear registry bumps nothing.
const closed = (schema) =>
  compile(buildAuthoringSchema(schema, ["any-gear-id"]));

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
  const git = (...args) =>
    execFileSync("git", ["-C", root, ...args], { encoding: "utf8" });
  const version = git(
    "tag",
    "--merged",
    "HEAD",
    "--sort=-version:refname",
  ).match(/^\d+\.\d+(\.\d+)?$/m)?.[0];
  if (version === undefined)
    throw new Error(
      "no format tag in this checkout: fetch the tags and the full history",
    );
  return {
    version,
    ...tree(
      (dir) => git("ls-tree", "--name-only", `${version}:${dir}`).split("\n"),
      (path) => git("show", `${version}:${path}`),
    ),
  };
}
