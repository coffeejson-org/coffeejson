#!/usr/bin/env node
// Validates one JSON document against the runtime schema, or against the strict
// authoring schema and the gear registry with `--authoring`.
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import {
  AUTHORING_SCHEMA_PATH,
  compileSchema,
  SCHEMA_PATH,
} from "./compile-schema.mjs";

const { values, positionals } = parseArgs({
  options: { authoring: { type: "boolean", default: false } },
  allowPositionals: true,
});
const [file] = positionals;
if (!file) {
  console.error(
    "usage: node tools/validate-doc.mjs [--authoring] <document.json>",
  );
  process.exit(2);
}
const validate = compileSchema(
  values.authoring ? AUTHORING_SCHEMA_PATH : SCHEMA_PATH,
);
const doc = JSON.parse(readFileSync(file, "utf8"));
const issues = validate(doc)
  ? []
  : (validate.errors ?? []).map((e) => [e.instancePath || "/", e.message]);
if (values.authoring) {
  const { gearRegistryIssues } = await import("../packages/core/dist/index.js");
  const registry = JSON.parse(
    readFileSync(new URL("../registries/gear.json", import.meta.url), "utf8"),
  );
  for (const issue of gearRegistryIssues(doc, registry))
    issues.push([issue.path, issue.message]);
}
if (issues.length === 0) {
  console.log(`ok  ${file}`);
} else {
  console.error(`FAIL  ${file}`);
  for (const [path, message] of issues)
    console.error(`      ${path} ${message}`);
  process.exit(1);
}
