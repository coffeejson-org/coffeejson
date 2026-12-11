#!/usr/bin/env node
// Validates JSON documents against the runtime schema, or against the strict
// authoring schema and the gear registry with `--authoring`.
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import {
  AUTHORING_SCHEMA_PATH,
  builtCore,
  compileSchema,
  SCHEMA_PATH,
} from "./compile-schema.mjs";

const { values, positionals: files } = parseArgs({
  options: { authoring: { type: "boolean", default: false } },
  allowPositionals: true,
});
if (files.length === 0) {
  console.error(
    "usage: node tools/validate-doc.mjs [--authoring] <document.json>...",
  );
  process.exit(2);
}
const validate = compileSchema(
  values.authoring ? AUTHORING_SCHEMA_PATH : SCHEMA_PATH,
);
const { gearRegistryIssues } = values.authoring ? await builtCore() : {};
const registry = JSON.parse(
  readFileSync(new URL("../registries/gear.json", import.meta.url), "utf8"),
);

/** Each issue as a path and a message. A file that cannot be read or parsed is one. */
function issuesOf(file) {
  let doc;
  try {
    doc = JSON.parse(readFileSync(file, "utf8"));
  } catch (err) {
    return [["", err.message]];
  }
  const issues = validate(doc)
    ? []
    : validate.errors.map((e) => [e.instancePath || "/", e.message]);
  for (const issue of gearRegistryIssues?.(doc, registry) ?? [])
    issues.push([issue.path, issue.message]);
  return issues;
}

for (const file of files) {
  const issues = issuesOf(file);
  if (issues.length === 0) {
    console.log(`ok  ${file}`);
    continue;
  }
  process.exitCode = 1;
  console.error(`FAIL  ${file}`);
  for (const [path, message] of issues)
    console.error(`      ${path} ${message}`);
}
