#!/usr/bin/env node
// One release of the specification, frozen as spec/<major.minor.patch>/: both
// schemas, each with its own `$id`, the chapters and the transport page.
//
//   node tools/cut-spec.mjs 1.2.0
//
// spec/SHA256SUMS holds one line for each frozen file, in the format that
// `shasum -a 256 -c` reads.

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { basename, join, posix } from "node:path";
import { fileURLToPath } from "node:url";

const SPEC_URL = "https://coffeejson.org/spec";
const BLOB = "https://github.com/coffeejson-org/coffeejson/blob";

/**
 * The format tags that no directory in spec/ holds, each at its commit. Not a
 * version floor: a later 1.1.1 is below 1.2.0 and is frozen like any release.
 */
export const UNFROZEN = new Map([
  ["1.0", "ec2033aa4031914614eb7d62129b38d8b3149df5"],
  ["1.1", "65b510ed197203294b38b30994339104025b8e31"],
]);

export const versionOf = (tag) => (/^\d+\.\d+$/.test(tag) ? `${tag}.0` : tag);
export const tagOf = (version) => version.replace(/\.0$/, "");

// A hook's GIT_DIR names another repository, and a replace ref another commit.
const { GIT_DIR, GIT_WORK_TREE, GIT_INDEX_FILE, ...env } = process.env;
let runs = 0;
/** How many times this process has started git, which is what these reads cost. */
export const gitRuns = () => runs;
const gitBytes = (root, args, input) => {
  runs++;
  return execFileSync("git", ["-C", root, ...args], {
    env: { ...env, GIT_NO_REPLACE_OBJECTS: "1" },
    input,
    maxBuffer: 64 * 1024 * 1024,
    stdio: [input === undefined ? "ignore" : "pipe", "pipe", "pipe"],
  });
};
const git = (root, ...args) => gitBytes(root, args).toString("utf8");

const TAG = /^(0|[1-9]\d*)\.(0|[1-9]\d*)(\.[1-9]\d*)?$/;

export const mergedTags = (root) =>
  git(root, "tag", "--no-column", "--merged", "HEAD", "--sort=-version:refname")
    .trim()
    .split("\n");

/** The format's tags, newest first. Package tags and tags off this branch are not among them. */
export const formatTags = (root, merged = mergedTags(root)) =>
  merged.filter((tag) => TAG.test(tag));

/** Tags on this branch that look like a release and are not spelled as one, such as `1.2.0` or `v1.2`. */
export const misspelledTags = (root, merged = mergedTags(root)) =>
  merged.filter((tag) => /^v?\d+(\.\d+)+(-.*)?$/.test(tag) && !TAG.test(tag));

/** The format tags that spec/ holds a directory for, newest first. */
export const frozenTags = (root) =>
  formatTags(root).filter((tag) => !UNFROZEN.has(tag));

/** Each tag that this checkout has, at its commit. */
export function commitsOf(root, tags) {
  const asked = [...new Set(tags)];
  if (asked.length === 0) return new Map();
  const answers = gitBytes(
    root,
    ["cat-file", "--batch-check=%(objectname) %(objecttype)"],
    asked.map((tag) => `refs/tags/${tag}^{commit}\n`).join(""),
  )
    .toString("utf8")
    .split("\n");
  return new Map(
    asked.flatMap((tag, i) => {
      const [, commit] = answers[i].match(/^([0-9a-f]+) commit$/) ?? [];
      return commit === undefined ? [] : [[tag, commit]];
    }),
  );
}

/** The commit of a tag, or undefined where this checkout has no such tag. */
export const commitOf = (root, tag) => commitsOf(root, [tag]).get(tag);

/** Whether a commit is in the history of a tag. */
export function isAncestor(root, commit, tag) {
  try {
    git(root, "merge-base", "--is-ancestor", commit, `refs/tags/${tag}`);
    return true;
  } catch {
    return false;
  }
}

// A commit's files, in two runs of git and not one for each file. Kept for the
// life of the process: a commit id names its bytes, where a tag can move.
const trees = new Map();
function treeOf(root, commit) {
  if (!trees.has(commit)) {
    const ids = git(root, "ls-tree", "-r", "-z", commit)
      .split("\0")
      .flatMap((line) => {
        const [, id, path] = line.match(/^\d+ blob ([0-9a-f]+)\t(.*)$/s) ?? [];
        return id === undefined ? [] : [[path, id]];
      });
    let files;
    trees.set(commit, {
      paths: ids.map(([path]) => path),
      files: () => (files ??= blobs(root, ids)),
    });
  }
  return trees.get(commit);
}

/** The bytes of each `[path, blob id]`, by path. */
function blobs(root, ids) {
  const batch = gitBytes(
    root,
    ["cat-file", "--batch"],
    ids.map(([, id]) => `${id}\n`).join(""),
  );
  const files = new Map();
  let at = 0;
  for (const [path] of ids) {
    const end = batch.indexOf("\n", at);
    const size = Number(batch.toString("latin1", at, end).split(" ")[2]);
    files.set(path, batch.subarray(end + 1, end + 1 + size));
    at = end + 1 + size + 1;
  }
  return files;
}

/** A commit's files, as `readWorkingTree` gives the checkout's. */
export function readAtCommit(root, commit) {
  const { paths, files } = treeOf(root, commit);
  return {
    read: (path) => {
      const bytes = files().get(path);
      if (bytes === undefined) throw new Error(`${commit} has no ${path}`);
      return bytes.toString("utf8");
    },
    list: (dir) => {
      const under = dir === "" ? "" : `${dir}/`;
      const names = paths
        .filter((path) => path.startsWith(under))
        .map((path) => path.slice(under.length).split("/")[0]);
      if (names.length === 0 && dir !== "")
        throw new Error(`${commit} has no ${dir}/`);
      return [...new Set(names)];
    },
  };
}

export function readAtTag(root, tag) {
  const commit = commitOf(root, tag);
  if (commit === undefined) throw new Error(`no tag ${tag} in this checkout`);
  return readAtCommit(root, commit);
}

export const readWorkingTree = (root) => ({
  read: (path) => readFileSync(join(root, path), "utf8"),
  list: (dir) => readdirSync(join(root, dir)),
});

/** The schema with another `$id`, and no other byte changed. */
export function withId(schema, id) {
  const line = /^ {2}"\$id": "[^"]*"/gm;
  if (schema.match(line)?.length !== 1)
    throw new Error("the schema has no single top-level `$id` line");
  return schema.replace(line, `  "$id": "${id}"`);
}

/** Each frozen file of a version: its name in spec/<version>/ and its text. */
export function frozenFiles(version, { read, list }) {
  const frozen = new Map([
    ["docs/schema/coffeejson-1.0.schema.json", "schema.json"],
    [
      "docs/schema/coffeejson-1.0.authoring.schema.json",
      "authoring.schema.json",
    ],
    ...list("docs/spec")
      .filter((f) => f.endsWith(".md"))
      .sort()
      .map((f) => [`docs/spec/${f}`, f]),
    ["docs/transport.md", "transport.md"],
  ]);
  const prose = (path) =>
    read(path).replace(/\]\(([^)\s]+)\)/g, (whole, href) => {
      if (/^(#|[a-z][a-z0-9+.-]*:)/i.test(href)) return whole;
      const [target, fragment] = href.split("#");
      const resolved = posix.join(posix.dirname(path), target);
      const url =
        frozen.get(resolved) ?? `${BLOB}/${tagOf(version)}/${resolved}`;
      return `](${url}${fragment ? `#${fragment}` : ""})`;
    });
  return new Map(
    [...frozen].map(([path, name]) => [
      name,
      path.endsWith(".json")
        ? withId(read(path), `${SPEC_URL}/${version}/${name}`)
        : prose(path),
    ]),
  );
}

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const recordLine = (path, bytes) => `${sha256(bytes)}  ${path}`;
const recordedPath = (line) => line.slice(66);

/** One version's lines of a record. */
export const recordLines = (record, version) =>
  record
    .split("\n")
    .filter((line) => recordedPath(line).startsWith(`${version}/`));

/** The record with one version's lines replaced, and no other line recomputed. */
export function recordWith(record, version, files) {
  const old = new Set(recordLines(record, version));
  const kept = record.split("\n").filter((line) => line && !old.has(line));
  const added = [...files].map(([name, text]) =>
    recordLine(`${version}/${name}`, text),
  );
  return `${[...kept, ...added]
    .sort((a, b) => (recordedPath(a) < recordedPath(b) ? -1 : 1))
    .join("\n")}\n`;
}

/** The record in a tree, empty for a tree from before there was one. */
export const recordIn = ({ list, read }) =>
  list("").includes("spec") && list("spec").includes("SHA256SUMS")
    ? read("spec/SHA256SUMS")
    : "";

/** What the record and the frozen files disagree on. `files` maps `<version>/<name>` to bytes. */
export function frozenFindings(files, record) {
  const findings = [];
  const lines = record.split("\n").filter(Boolean);
  for (const line of lines)
    if (!/^[0-9a-f]{64} {2}\S+$/.test(line))
      findings.push(`spec/SHA256SUMS holds a line no tool writes: ${line}`);
  const recorded = new Map(
    lines.map((line) => [recordedPath(line), line.slice(0, 64)]),
  );
  if (recorded.size !== lines.length)
    findings.push("spec/SHA256SUMS names a file twice");
  for (const [path, bytes] of files) {
    const want = recorded.get(path);
    if (want === undefined)
      findings.push(`spec/${path} is not in spec/SHA256SUMS`);
    else if (want !== sha256(bytes))
      findings.push(
        `spec/${path} changed after it was cut: recorded ${want}, is ${sha256(bytes)}. Restore it with git. A fix ships in the next release`,
      );
    else if (path.endsWith(".json")) {
      const id = JSON.parse(bytes).$id;
      if (id !== `${SPEC_URL}/${path}`)
        findings.push(`spec/${path} carries the $id ${id}`);
    }
  }
  for (const path of recorded.keys())
    if (!files.has(path))
      findings.push(`spec/${path} is in spec/SHA256SUMS and is gone`);
  return findings;
}

/** What sits beside the version directories and is no part of a release. */
export const strays = (root) =>
  readdirSync(join(root, "spec"), { withFileTypes: true })
    .filter((entry) => !entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => name !== "SHA256SUMS" && name !== ".DS_Store");

/** Each frozen file in the tree, `<version>/<name>` → bytes. */
export function frozenTree(root) {
  const spec = join(root, "spec");
  return new Map(
    readdirSync(spec, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .flatMap(({ name: version }) =>
        readdirSync(join(spec, version))
          .filter((name) => name !== ".DS_Store")
          .map((name) => [
            `${version}/${name}`,
            readFileSync(join(spec, version, name)),
          ]),
      ),
  );
}

export const recordNow = (root) =>
  readFileSync(join(root, "spec", "SHA256SUMS"), "utf8");

if (import.meta.main) {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const [version, ...rest] = process.argv.slice(2);
  const die = (message) => {
    console.error(`${basename(process.argv[1])}: ${message}`);
    process.exit(1);
  };
  if (
    !/^(0|[1-9]\d*)(\.(0|[1-9]\d*)){2}$/.test(version ?? "") ||
    rest.length > 0
  )
    die("usage: cut-spec.mjs <major.minor.patch>");
  if (UNFROZEN.has(tagOf(version)) || commitOf(root, tagOf(version)))
    die(`${version} is released, and a released directory is never cut again`);
  const files = frozenFiles(version, readWorkingTree(root));
  const stated = files.get("01-overview.md").match(/version \*\*([\d.]+)\*\*/);
  if (stated?.[1] !== version)
    die(`01-overview.md states ${stated?.[1]}, not ${version}`);
  const dir = join(root, "spec", version);
  if (existsSync(dir)) rmSync(dir, { recursive: true });
  mkdirSync(dir, { recursive: true });
  for (const [name, text] of files) writeFileSync(join(dir, name), text);
  writeFileSync(
    join(root, "spec", "SHA256SUMS"),
    recordWith(recordNow(root), version, files),
  );
  console.log(`cut spec/${version}/: ${files.size} files`);
}
