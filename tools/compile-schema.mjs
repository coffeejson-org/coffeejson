#!/usr/bin/env node
// One ajv setup and one spelling of the schema's path, for every in-repo tool
// that validates. The day a 1.1 file appears, the filename changes here.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const root = fileURLToPath(new URL("..", import.meta.url));

export const SCHEMA_PATH = join(
  root,
  "docs",
  "schema",
  "coffeejson-1.0.schema.json",
);
export const AUTHORING_SCHEMA_PATH = join(
  root,
  "docs",
  "schema",
  "coffeejson-1.0.authoring.schema.json",
);

/**
 * A fresh ajv, formats added — the setup every validating tool needs. Not
 * optimized: that pass is half of a compile, and pays back only over more
 * documents than this repository has.
 */
export function schemaCompiler(options) {
  const ajv = new Ajv2020({
    allErrors: true,
    code: { optimize: false },
    ...options,
  });
  addFormats(ajv);
  return ajv;
}

/** The built core package, or an exit that says how to build it. */
export async function builtCore() {
  try {
    return await import("../packages/core/dist/index.js");
  } catch (err) {
    if (err.code !== "ERR_MODULE_NOT_FOUND") throw err;
    console.error(
      "packages/core is not built: run `pnpm --filter @coffeejson/core build`",
    );
    process.exit(2);
  }
}

export function compileSchema(path = SCHEMA_PATH) {
  return schemaCompiler().compile(JSON.parse(readFileSync(path, "utf8")));
}
