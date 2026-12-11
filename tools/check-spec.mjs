#!/usr/bin/env node
// The releases in spec/ against the format tags and spec/SHA256SUMS. The
// harness and the site build both read `releaseFindings`, because the deploy
// runs no harness.

import { isDeepStrictEqual } from "node:util";
import { constraints } from "./check-bump.mjs";
import {
  commitsOf,
  formatTags,
  frozenFiles,
  frozenFindings,
  frozenTree,
  isAncestor,
  mergedTags,
  misspelledTags,
  readAtCommit,
  readWorkingTree,
  recordIn,
  recordLines,
  recordNow,
  strays,
  tagOf,
  UNFROZEN,
  versionOf,
} from "./cut-spec.mjs";

/** The lines of an earlier record that this one no longer has. */
export const lostLines = (earlier, record) => {
  const lines = new Set(record.split("\n"));
  return earlier.split("\n").filter((line) => line && !lines.has(line));
};

/**
 * Which tags and which directories there are. `at` maps each format tag, and
 * each tag of `unfrozen` in this checkout, to its commit and to whether that
 * commit holds the cut tool.
 */
export function tagFindings(at, versions, unfrozen = UNFROZEN) {
  const findings = [];
  for (const [tag, commit] of unfrozen) {
    const found = at.get(tag);
    if (found === undefined)
      findings.push(`tag ${tag} is not in this checkout`);
    else if (found.commit !== commit)
      findings.push(`tag ${tag} is at ${found.commit}, not at ${commit}`);
    else if (found.cuts)
      findings.push(`tag ${tag} holds the cut tool, so its release is frozen`);
    if (versions.includes(versionOf(tag)))
      findings.push(`spec/${versionOf(tag)}/ is a release from before spec/`);
  }
  for (const tag of at.keys())
    if (!unfrozen.has(tag) && !versions.includes(versionOf(tag)))
      findings.push(
        `tag ${tag} has no spec/${versionOf(tag)}/. Tag the commit that holds the cut`,
      );
  return findings;
}

/** What a released directory and the files its tag cuts to disagree on. */
export function cutFindings(version, from, cut, files) {
  const names = [...files.keys()]
    .filter((path) => path.startsWith(`${version}/`))
    .map((path) => path.slice(version.length + 1));
  const stale = [
    ...[...cut]
      .filter(
        ([name, text]) => files.get(`${version}/${name}`)?.toString() !== text,
      )
      .map(([name]) => name),
    ...names.filter((name) => !cut.has(name)),
  ];
  return stale.length === 0
    ? []
    : [`spec/${version}/ is not what ${from} cuts to: ${stale.join(", ")}`];
}

/** The patch releases that change what the schema accepts. `rules` is undefined for a release that is not there. */
export const patchFindings = (versions, rules) =>
  versions.flatMap((version) => {
    const [major, minor, patch] = version.split(".").map(Number);
    if (patch === 0) return [];
    const before = `${major}.${minor}.${patch - 1}`;
    try {
      if (rules(before) === undefined)
        return [`patch release ${version} has no ${before} before it`];
      return isDeepStrictEqual(rules(version), rules(before))
        ? []
        : [`patch release ${version} changes what the schema accepts`];
    } catch (err) {
      return [`patch release ${version} cannot be compared: ${err.message}`];
    }
  });

export const versionsOf = (files) => [
  ...new Set([...files.keys()].map((path) => path.split("/")[0])),
];

/** The schema's rules: no `$id`, no wording, and no gear id list, which is the registry's and bumps nothing. */
function rulesOf(text, name, gearIds) {
  const { $id, ...schema } = JSON.parse(text);
  // An authoring schema cut before 1.3 lists the registry's gear ids, and registry data bumps nothing.
  if (name === "authoring.schema.json" && gearIds !== undefined)
    for (const rule of schema.$defs?.gear?.allOf ?? []) {
      const ids = rule.if?.properties?.id?.enum;
      if (Array.isArray(ids) && isDeepStrictEqual([...ids].sort(), gearIds))
        rule.if.properties.id.enum = [];
    }
  const rules = constraints(schema);
  return { rules, held: heldInWording(schema, rules) };
}

/**
 * What a reference reaches that the wording strip removed or changed, and so is
 * a rule. A reference this cannot follow holds the whole schema.
 */
function heldInWording(schema, rules) {
  const refs = [];
  const collect = (node) => {
    if (node === null || typeof node !== "object") return;
    for (const [key, value] of Object.entries(node))
      if (
        (key === "$ref" || key === "$dynamicRef") &&
        typeof value === "string"
      )
        refs.push(value);
      else collect(value);
  };
  collect(schema);
  return refs.flatMap((ref) => {
    let pointer;
    try {
      pointer = decodeURIComponent(ref.slice(1));
    } catch {
      return [[ref, schema]];
    }
    if (!ref.startsWith("#") || (pointer !== "" && !pointer.startsWith("/")))
      return [[ref, schema]];
    const at = (root) =>
      pointer
        .split("/")
        .slice(1)
        .map((part) => part.replace(/~1/g, "/").replace(/~0/g, "~"))
        .reduce((node, part) => node?.[part], root);
    const target = at(schema);
    return target !== undefined &&
      isDeepStrictEqual(constraints(target), at(rules))
      ? []
      : [[ref, target]];
  });
}

/** Every gear id and alias that a release's registry carries, as the authoring generator lists them. */
function gearIdsOf(read) {
  try {
    const { gear } = JSON.parse(read("registries/gear.json"));
    return gear.flatMap((entry) => [entry.id, ...(entry.aliases ?? [])]).sort();
  } catch {
    return undefined;
  }
}

const SCHEMAS = [
  ["schema.json", "docs/schema/coffeejson-1.0.schema.json"],
  ["authoring.schema.json", "docs/schema/coffeejson-1.0.authoring.schema.json"],
];

/** What is wrong with the releases in spec/, and with the tags they come from. */
export function releaseFindings(root, unfrozen = UNFROZEN) {
  const files = frozenTree(root);
  const record = recordNow(root);
  const versions = versionsOf(files);
  const merged = mergedTags(root);
  const released = formatTags(root, merged);
  const tags = released.filter((tag) => !unfrozen.has(tag));
  const commits = commitsOf(root, [
    ...released,
    ...unfrozen.keys(),
    ...versions.map(tagOf),
  ]);
  const treeAt = (tag) => readAtCommit(root, commits.get(tag));
  const at = new Map(
    [...new Set([...released, ...unfrozen.keys()])].flatMap((tag) => {
      const commit = commits.get(tag);
      if (commit === undefined) return [];
      const { list } = treeAt(tag);
      const cuts =
        list("").includes("tools") && list("tools").includes("cut-spec.mjs");
      return [[tag, { commit, cuts }]];
    }),
  );
  const rules = (version) => {
    const tag = tagOf(version);
    if (unfrozen.has(tag) && !at.has(tag)) return undefined;
    const texts = SCHEMAS.map(([name, path]) =>
      unfrozen.has(tag)
        ? treeAt(tag).read(path)
        : files.get(`${version}/${name}`),
    );
    if (texts.includes(undefined)) return undefined;
    const source = at.has(tag) ? treeAt(tag) : readWorkingTree(root);
    return texts.map((text, i) =>
      rulesOf(text, SCHEMAS[i][0], gearIdsOf(source.read)),
    );
  };
  const recordedAt = new Map(tags.map((tag) => [tag, recordIn(treeAt(tag))]));
  const recorded = new Set(
    [...recordedAt.values()].flatMap((text) =>
      text
        .split("\n")
        .filter(Boolean)
        .map((line) => line.slice(66).split("/")[0]),
    ),
  );
  return [
    ...frozenFindings(files, record),
    ...strays(root).map((name) => `spec/${name} is no part of a release`),
    ...misspelledTags(root, merged).map(
      (tag) => `tag ${tag} is not a format tag: 1.2.0 is tagged 1.2`,
    ),
    ...tagFindings(at, versions, unfrozen),
    ...versions
      .filter((version) => !tags.includes(tagOf(version)))
      .filter((version) => commits.has(tagOf(version)))
      .filter((version) => !unfrozen.has(tagOf(version)))
      .filter((version) => !isAncestor(root, "HEAD", tagOf(version)))
      .map((version) => `tag ${tagOf(version)} is not on this branch`),
    ...[...recorded]
      .filter((version) => !tags.includes(tagOf(version)))
      .map(
        (version) =>
          `spec/${version}/ is recorded at a tag, and its own tag is gone`,
      ),
    ...tags.flatMap((tag) => {
      const version = versionOf(tag);
      try {
        return [
          ...cutFindings(
            version,
            `tag ${tag}`,
            frozenFiles(version, treeAt(tag)),
            files,
          ),
          ...lostLines(recordedAt.get(tag), record).map(
            (line) =>
              `spec/SHA256SUMS lost a line that tag ${tag} recorded: ${line}`,
          ),
          ...lostLines(
            recordLines(record, version).join("\n"),
            recordedAt.get(tag),
          ).map((line) => `tag ${tag} does not record its own line: ${line}`),
        ];
      } catch (err) {
        return [`tag ${tag} cannot be read: ${err.message}`];
      }
    }),
    ...patchFindings(versions, rules),
  ];
}
