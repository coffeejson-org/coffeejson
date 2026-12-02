#!/usr/bin/env node
// The plugin's version against the commit a push or pull request starts from. A
// push that changes plugins/coffeejson raises the version once; later changes in
// the same push need no second raise.
//
//   node tools/check-plugin-version.mjs <base commit>

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const PLUGIN = "plugins/coffeejson";
const MANIFEST = `${PLUGIN}/plugin.json`;

const newer = (a, b) => {
  const [x, y] = [a, b].map((v) => v.split(".").map(Number));
  const i = x.findIndex((part, j) => part !== y[j]);
  return i !== -1 && x[i] > y[i];
};

/** What is wrong with the version, or null. `before` is undefined where the base has no plugin. */
export function pluginVersionFinding({ changed, before, after }) {
  if (!changed || before === undefined || newer(after, before)) return null;
  return `${PLUGIN} changed, and its version ${after} is not above ${before}, the version it was pushed at`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const base = process.argv[2] ?? "";
  if (/^0*$/.test(base)) {
    console.log("check-plugin-version: no base commit, nothing to compare");
    process.exit(0);
  }
  const git = (...args) =>
    execFileSync("git", ["-C", root, ...args], { encoding: "utf8" });
  let before;
  try {
    before = JSON.parse(git("show", `${base}:${MANIFEST}`)).version;
  } catch {
    git("cat-file", "-e", `${base}^{commit}`);
  }
  let changed = false;
  try {
    git("diff", "--quiet", base, "HEAD", "--", PLUGIN);
  } catch {
    changed = true;
  }
  const after = JSON.parse(readFileSync(`${root}/${MANIFEST}`, "utf8")).version;
  const finding = pluginVersionFinding({ changed, before, after });
  if (finding) {
    console.error(`check-plugin-version: ${finding}`);
    process.exit(1);
  }
  console.log(
    `check-plugin-version: ${changed ? `${before} → ${after}` : "unchanged"}`,
  );
}
