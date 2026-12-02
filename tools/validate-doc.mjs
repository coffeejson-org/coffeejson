#!/usr/bin/env node
// Validates one JSON document against the runtime schema, or against the strict
// authoring schema with `--authoring`.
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
if (validate(doc)) {
  console.log(`ok  ${file}`);
} else {
  console.error(`FAIL  ${file}`);
  for (const e of validate.errors ?? [])
    console.error(`      ${e.instancePath || "/"} ${e.message}`);
  process.exit(1);
}
