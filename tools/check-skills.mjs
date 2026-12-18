#!/usr/bin/env node

const PLUGIN = "plugins/coffeejson";
const MANIFEST = `${PLUGIN}/plugin.json`;
const MANIFEST_COPY = `${PLUGIN}/.claude-plugin/plugin.json`;
const MARKETPLACE = ".claude-plugin/marketplace.json";
const PLUGIN_SCHEMA =
  "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json";
const REPOSITORY = "https://github.com/coffeejson-org/coffeejson";

const FRONTMATTER_KEYS = new Set([
  "name",
  "description",
  "license",
  "compatibility",
  "metadata",
  "allowed-tools",
]);
const MANIFEST_KEYS = new Set([
  "$schema",
  "name",
  "version",
  "description",
  "author",
  "homepage",
  "repository",
  "license",
  "keywords",
  "extensions",
]);
const SKILL_NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const PLUGIN_NAME = /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/;
const FORMAT_VERSION = /(?<![\w./-])v?1\.\d+(?:\.\d+)?\b/g;

// Escapes and one-letter classes keep each pattern from matching its own source.
const TOKENS = [
  [
    "a local path or a session URL",
    /\/(?:Users|home)\/[a-z]|~\/(?:Documents|Projects)\/|claude\.ai\/code\/session/i,
  ],
  ["a session trailer", /claude[-]session/i],
  ["a decision-record reference", /(?<![a-z])ad[r](?![a-z])/i],
];
// A standard that shares the shape is listed rather than the pattern loosened.
const DECISION_CODE = /\b[A-Z]{1,4}-[0-9]{1,3}\b/;
const STANDARDS =
  /ISO-8601|ISO-3166|ISO-4217|BCP-47|RFC-2119|RFC-8174|RFC-4647|UTF-8|UTF-16|CC0-1|SHA-1|SHA-256/;

const codeSpans = (text) =>
  new Set(
    text
      .split("\n")
      .flatMap((line) => [...line.matchAll(/`([^`]+)`/g)].map((m) => m[1])),
  );

const resolveFrom = (path, target) => {
  const out = [];
  for (const part of [...path.split("/").slice(0, -1), ...target.split("/")]) {
    if (part === "" || part === ".") continue;
    if (part === "..") {
      if (out.length === 0) return null;
      out.pop();
    } else out.push(part);
  }
  return out.join("/");
};

const plain = (text) => text.replace(/[`*]/g, "");

export function headingsOf(texts) {
  const found = new Set();
  for (const text of texts) {
    let inFence = false;
    for (const line of text.split("\n")) {
      if (/^\s*```/.test(line)) inFence = !inFence;
      const m = inFence ? null : /^#{1,6} (.+)$/.exec(line);
      if (!m) continue;
      const heading = plain(m[1])
        .replace(/^[\d.]+ /, "")
        .trim();
      found.add(heading);
      found.add(heading.split(/ —|, | \(|: /)[0]);
    }
  }
  return found;
}

function readFrontmatter(text) {
  const errors = [];
  const values = new Map();
  const lines = text.split("\n");
  if (lines[0] !== "---")
    return { values, errors: ["does not open with a --- frontmatter line"] };
  const close = lines.indexOf("---", 1);
  if (close === -1)
    return { values, errors: ["frontmatter is never closed by ---"] };
  for (const line of lines.slice(1, close)) {
    if (!/^[A-Za-z][A-Za-z0-9_-]*:/.test(line)) {
      errors.push(`"${line}" is not a key: value mapping`);
      continue;
    }
    const at = line.indexOf(": ");
    if (at === -1) {
      errors.push(`"${line}" declares a key with no value`);
      continue;
    }
    const key = line.slice(0, at);
    const value = line.slice(at + 2);
    if (values.has(key)) errors.push(`${key} appears twice`);
    values.set(key, value);
    if (/^["']/.test(value)) {
      errors.push(`${key} is quoted; rephrase it as a plain scalar`);
      continue;
    }
    if (value.includes(": ")) errors.push(`${key} holds a colon-space`);
    if (value.endsWith(":")) errors.push(`${key} ends in a colon`);
    if (value.includes(" #")) errors.push(`${key} holds a space-hash`);
    if ("-?:,[]{}#&*!|>%@`".includes(value[0] ?? ""))
      errors.push(`${key} opens with a YAML indicator`);
  }
  return { values, errors };
}

const parsed = (text) => {
  try {
    const value = JSON.parse(text);
    return typeof value === "object" && value !== null ? value : null;
  } catch {
    return null;
  }
};

// The page that names each reference implementation by its exact exports.
const SDK_PAGE =
  "plugins/coffeejson/skills/coffeejson-integration/references/sdk-surfaces.md";

export function skillFindings({
  files,
  exists,
  headings,
  versionAllow,
  isLink,
  referencePackages = [],
}) {
  const findings = [];
  const report = (rule, path, error) =>
    findings.push({ label: `${rule} ${path}`, error });

  // An agent that reads the page takes its list as the whole of it, so a
  // reference implementation the specification names and the page leaves out
  // is one the agent never offers.
  if (files.has(SDK_PAGE)) {
    const sections = new Set(
      [...files.get(SDK_PAGE).matchAll(/^## `([^`]+)`$/gm)].map((m) => m[1]),
    );
    for (const name of referencePackages)
      if (!sections.has(name))
        report(
          "packages",
          SDK_PAGE,
          `no section for ${name}, a reference implementation the specification names`,
        );
  }

  const skillRoots = [...files.keys()]
    .map((path) => /^(plugins\/[^/]+)\/skills\/([^/]+)\/SKILL\.md$/.exec(path))
    .filter(Boolean)
    .map(([path, plugin, name]) => ({
      path,
      plugin,
      name,
      root: `${plugin}/skills/${name}`,
    }));
  if (skillRoots.length === 0)
    report("empty", "plugins", "no plugins/*/skills/*/SKILL.md found");
  for (const path of [MANIFEST, MARKETPLACE])
    if (!files.has(path)) report("empty", path, "missing");

  for (const { path, plugin, name: directory, root } of skillRoots) {
    const text = files.get(path);
    const { values, errors } = readFrontmatter(text);
    for (const error of errors) report("frontmatter", path, error);
    const name = values.get("name") ?? "";
    const description = values.get("description") ?? "";
    if (name !== directory)
      report("frontmatter", path, `name "${name}" is not its directory's`);
    if (!SKILL_NAME.test(name) || name.length > 64)
      report("frontmatter", path, `name "${name}" is not a valid skill name`);
    if (description.length < 1 || description.length > 1024)
      report(
        "frontmatter",
        path,
        `description is ${description.length} characters, outside 1 to 1024`,
      );
    if (!values.get("license"))
      report("frontmatter", path, "declares no license");
    for (const key of values.keys())
      if (!FRONTMATTER_KEYS.has(key))
        report("frontmatter", path, `key "${key}" is not an Agent Skills key`);
    const lines = text.split("\n").length - 1;
    if (lines > 500)
      report("frontmatter", path, `is ${lines} lines; keep it within 500`);

    const readme = files.get(`${root}/README.md`);
    if (readme === undefined)
      report("index", path, "ships no README.md beside it");
    else if (!/^## Tuning/m.test(readme))
      report("index", `${root}/README.md`, "has no ## Tuning section");
    if (!files.get(`${plugin}/README.md`)?.includes(directory))
      report("index", path, `is missing from ${plugin}/README.md`);

    for (const [file, body] of files) {
      if (!file.startsWith(`${root}/`) || !file.endsWith(".md")) continue;
      skillFileFindings(file, body, root);
    }
  }

  function skillFileFindings(file, body, root) {
    for (const m of body.matchAll(/\]\(([^)]*)\)/g)) {
      const link = m[1];
      if (/^#|:\/\/|^mailto:/.test(link)) continue;
      const target = link.split("#")[0];
      if (target === "") continue;
      if (target.startsWith("/")) {
        report("link", file, `"${link}" is an absolute path`);
        continue;
      }
      const resolved = resolveFrom(file, target);
      if (!resolved?.startsWith(`${root}/`))
        report("link", file, `"${link}" resolves outside ${root}/`);
      else if (
        !files.has(resolved) &&
        ![...files.keys()].some((f) => f.startsWith(`${resolved}/`))
      )
        report("link", file, `"${link}" names no file`);
    }

    for (const span of codeSpans(body)) {
      if (/^references\/.*\.md$/.test(span)) {
        if (!files.has(`${root}/${span}`))
          report("reference", file, `\`${span}\` does not exist in ${root}`);
      } else if (
        !span.includes("/") &&
        span.endsWith(".md") &&
        span !== "README.md" &&
        span !== "SKILL.md" &&
        file !== `${root}/README.md` &&
        files.has(`${root}/references/${span}`)
      )
        report("reference", file, `\`${span}\` is not a path from the root`);
      if (namesRepositoryPath(span) && !exists(span))
        report("path", file, `\`${span}\` does not exist in this repository`);
    }

    const prose = plain(body.replace(/\s+/g, " "));
    for (const m of prose.matchAll(/\bsection (?=[A-Z])/g)) {
      const cited = prose.slice(m.index + m[0].length);
      const known = [...headings].some(
        (h) => cited.startsWith(h) && !/\w/.test(cited[h.length] ?? ""),
      );
      if (!known)
        report(
          "section",
          file,
          `no heading matches section "${cited.slice(0, 60)}"`,
        );
    }

    for (const m of body.matchAll(FORMAT_VERSION))
      if (!versionAllow.some((a) => a.file === file && a.token === m[0]))
        report("version", file, `states the version "${m[0]}"`);
  }

  if (files.has(MANIFEST)) {
    const text = files.get(MANIFEST);
    const manifest = parsed(text);
    if (manifest === null) report("manifest", MANIFEST, "is not a JSON object");
    else {
      for (const key of Object.keys(manifest))
        if (!MANIFEST_KEYS.has(key))
          report("manifest", MANIFEST, `key "${key}" is not a manifest key`);
      if (manifest.$schema !== PLUGIN_SCHEMA)
        report("manifest", MANIFEST, `$schema is not ${PLUGIN_SCHEMA}`);
      const name = manifest.name ?? "";
      if (!PLUGIN_NAME.test(name) || name.length > 64 || /--|\.\./.test(name))
        report("manifest", MANIFEST, `name "${name}" is not a plugin name`);
      if (!/^\d+\.\d+\.\d+$/.test(manifest.version ?? ""))
        report("manifest", MANIFEST, "version is not x.y.z");
      if (manifest.repository !== REPOSITORY)
        report("manifest", MANIFEST, `repository is not ${REPOSITORY}`);
    }
    if (files.get(MANIFEST_COPY) !== text)
      report("copy", MANIFEST_COPY, `does not match ${MANIFEST}`);
    for (const path of [MANIFEST, MANIFEST_COPY])
      if (files.has(path) && isLink(path))
        report("copy", path, "is a link, which some checkouts write as text");

    if (files.has(MARKETPLACE)) {
      const marketplace = parsed(files.get(MARKETPLACE));
      const entries = marketplace?.plugins;
      const entry = Array.isArray(entries) ? entries[0] : undefined;
      if (!Array.isArray(entries) || entries.length !== 1)
        report("marketplace", MARKETPLACE, "does not list exactly one plugin");
      if (entry?.name === undefined || entry.name !== manifest?.name)
        report("marketplace", MARKETPLACE, "entry name is not the manifest's");
      if (entry?.source !== `./${PLUGIN}`)
        report("marketplace", MARKETPLACE, `source is not ./${PLUGIN}`);
      if (entry && "version" in entry)
        report("marketplace", MARKETPLACE, "entry states a second version");
      if (!marketplace?.description)
        report("marketplace", MARKETPLACE, "has no description");
    }
  }

  for (const [path, text] of files)
    for (const line of text.split("\n")) {
      for (const [what, pattern] of TOKENS)
        if (pattern.test(line)) report("token", path, `${what}: ${line}`);
      if (DECISION_CODE.test(line) && !STANDARDS.test(line))
        report("token", path, `a decision code: ${line}`);
    }

  return findings;
}

function namesRepositoryPath(span) {
  if (span.includes("://") || span.startsWith("/")) return false;
  if (/[< ]/.test(span) || span.startsWith("references/")) return false;
  if (span === "CHANGELOG.md" || span === "CONTRIBUTING.md") return true;
  return span.includes("/") && /\.(md|json|mjs|txt)$/.test(span);
}
