#!/usr/bin/env node
// The published schema files and the gear registry, copied into the package so
// `@coffeejson/core/schema` and `@coffeejson/core/registries/gear.json` resolve
// offline and version-locked. `docs/schema/` and `registries/` are the source;
// this copy is generated on every build and test run, so it cannot drift.

import { copyFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const pkg = fileURLToPath(new URL("..", import.meta.url));
const repo = fileURLToPath(new URL("../../..", import.meta.url));

export const SCHEMA_FILES = [
  "coffeejson-1.0.schema.json",
  "coffeejson-1.0.authoring.schema.json",
];

mkdirSync(join(pkg, "schema"), { recursive: true });
for (const file of SCHEMA_FILES)
  copyFileSync(join(repo, "docs", "schema", file), join(pkg, "schema", file));
mkdirSync(join(pkg, "registries"), { recursive: true });
copyFileSync(
  join(repo, "registries", "gear.json"),
  join(pkg, "registries", "gear.json"),
);
