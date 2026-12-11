#!/usr/bin/env node
// `releaseFindings` against a repository that this file builds: 9.7 is tagged
// from before the cut tool, 9.8 and its patch are cut and tagged. Each probe
// breaks a copy in one way and names the finding that must follow.

import { execFileSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { releaseFindings } from "./check-spec.mjs";
import { frozenFiles, readWorkingTree, recordWith } from "./cut-spec.mjs";

const { GIT_DIR, GIT_WORK_TREE, GIT_INDEX_FILE, ...inherited } = process.env;
const env = {
  ...inherited,
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
};
const git = (dir, ...args) =>
  execFileSync(
    "git",
    [
      "-C",
      dir,
      "-c",
      "user.name=probe",
      "-c",
      "user.email=probe@example.com",
      "-c",
      "commit.gpgsign=false",
      "-c",
      "tag.gpgsign=false",
      "-c",
      "core.hooksPath=/dev/null",
      ...args,
    ],
    { encoding: "utf8", env, stdio: ["ignore", "pipe", "pipe"] },
  ).trim();

const put = (dir, path, text) => {
  mkdirSync(dirname(join(dir, path)), { recursive: true });
  writeFileSync(join(dir, path), text);
};
// `y` is held by a rule kept in a `default`, which is wording only to a reader that ignores references.
const schema = (rule, title, wordingRule, gear) =>
  `${JSON.stringify(
    {
      $id: "https://example.com/s",
      title,
      properties: {
        x: { minLength: rule },
        y: {
          allOf: [{ $ref: "#/properties/y/default/title" }],
          default: { title: { maxLength: wordingRule } },
        },
      },
      $defs: {
        gear: {
          allOf: [
            {
              if: { properties: { id: gear === null ? {} : { enum: gear } } },
              // biome-ignore lint/suspicious/noThenProperty: JSON Schema's `then` keyword
              then: { not: { anyOf: [{ required: ["brand"] }] } },
            },
          ],
        },
      },
    },
    null,
    2,
  )}\n`;
const documents = (
  dir,
  rule,
  title = "T",
  { wordingRule = 9, registry = ["g1"], gear = registry } = {},
) => {
  put(
    dir,
    "docs/schema/coffeejson-1.0.schema.json",
    schema(rule, title, wordingRule, null),
  );
  put(
    dir,
    "docs/schema/coffeejson-1.0.authoring.schema.json",
    schema(rule, title, wordingRule, gear),
  );
  put(
    dir,
    "registries/gear.json",
    JSON.stringify({ gear: registry.map((id) => ({ id })) }),
  );
  put(dir, "docs/spec/01-overview.md", "# Overview [t](../transport.md)\n");
  put(dir, "docs/transport.md", "# Transport [o](spec/01-overview.md)\n");
};
const cut = (dir, version) => {
  const record = join(dir, "spec/SHA256SUMS");
  const files = frozenFiles(version, readWorkingTree(dir));
  for (const [name, text] of files) put(dir, `spec/${version}/${name}`, text);
  writeFileSync(
    record,
    recordWith(readFileSync(record, "utf8"), version, files),
  );
};
const commit = (dir) => {
  git(dir, "add", "-A");
  git(dir, "commit", "-qm", "probe", "--allow-empty");
};

/** `[label, finding]` for each probe, and whether the finding was the one it names. */
export function releaseProbes() {
  const top = mkdtempSync(join(tmpdir(), "spec-probe-"));
  try {
    const base = join(top, "base");
    mkdirSync(base);
    // No template: its sample hooks are most of what each probe would copy.
    git(base, "init", "-q", "-b", "main", "--template=");
    documents(base, 1);
    put(base, "tools/other.mjs", "");
    put(base, "spec/SHA256SUMS", "");
    commit(base);
    git(base, "tag", "9.7");
    const first = git(base, "rev-parse", "9.7");
    put(base, "tools/cut-spec.mjs", "");
    cut(base, "9.8.0");
    commit(base);
    git(base, "tag", "9.8");
    documents(base, 1, "Another title");
    cut(base, "9.8.1");
    commit(base);
    git(base, "tag", "9.8.1");
    // One pack and not a file for each object, because every probe copies it.
    git(base, "repack", "-adq");
    const unfrozen = new Map([["9.7", first]]);
    const edit = (path, change) => (dir) =>
      writeFileSync(
        join(dir, path),
        change(readFileSync(join(dir, path), "utf8")),
      );
    const all = [
      ["a clean repository", null, () => {}],
      [
        "a changed byte",
        /changed after it was cut/,
        edit("spec/9.8.0/transport.md", (text) => `${text}x`),
      ],
      [
        "a file edited and recorded again",
        /is not what tag 9\.8 cuts to/,
        (dir) => {
          const path = join(dir, "spec/9.8.0/transport.md");
          writeFileSync(path, "edited\n");
          edit("spec/SHA256SUMS", (text) =>
            recordWith(
              text,
              "9.8.0",
              [
                "01-overview.md",
                "authoring.schema.json",
                "schema.json",
                "transport.md",
              ].map((name) => [
                name,
                readFileSync(join(dir, "spec/9.8.0", name)),
              ]),
            ),
          )(dir);
        },
      ],
      [
        "a lost record line",
        /lost a line that tag 9\.8 recorded/,
        edit("spec/SHA256SUMS", (text) =>
          text.replace(/^.*9\.8\.0\/transport\.md\n/m, ""),
        ),
      ],
      [
        "a release and its lines removed",
        /is not what tag 9\.8 cuts to/,
        (dir) => {
          rmSync(join(dir, "spec/9.8.0"), { recursive: true });
          edit("spec/SHA256SUMS", (text) =>
            text.replace(/^.*9\.8\.0\/.*\n/gm, ""),
          )(dir);
        },
      ],
      [
        "a tag on a commit from before its cut",
        /does not record its own line/,
        (dir) => git(dir, "tag", "-f", "9.8.1", "9.8"),
      ],
      [
        "a tag with no cut",
        /tag 9\.9 has no spec/,
        (dir) => git(dir, "tag", "9.9"),
      ],
      [
        "an unfrozen tag that moved",
        /tag 9\.7 is at/,
        (dir) => git(dir, "tag", "-f", "9.7", "9.8"),
      ],
      [
        "a frozen tag that is not on this branch",
        /tag 9\.8\.1 is not on this branch/,
        (dir) => {
          git(dir, "reset", "-q", "--soft", "9.8");
          put(dir, "tools/other.mjs", "x");
          commit(dir);
        },
      ],
      [
        "an older tag that is gone",
        /recorded at a tag, and its own tag is gone/,
        (dir) => git(dir, "tag", "-d", "9.8"),
      ],
      [
        "a misspelled tag",
        /tag 9\.9\.0 is not a format tag/,
        (dir) => git(dir, "tag", "9.9.0"),
      ],
      [
        "a stray file",
        /notes\.md is no part of a release/,
        (dir) => put(dir, "spec/notes.md", ""),
      ],
      [
        "a patch release that changes a rule",
        /patch release 9\.8\.2 changes/,
        (dir) => {
          documents(dir, 2, "Another title");
          cut(dir, "9.8.2");
        },
      ],
      [
        "a patch release that changes an authoring rule",
        /patch release 9\.8\.2 changes/,
        (dir) => {
          documents(dir, 1, "Another title");
          put(
            dir,
            "docs/schema/coffeejson-1.0.authoring.schema.json",
            schema(2),
          );
          cut(dir, "9.8.2");
        },
      ],
      [
        "a patch release whose registry alone changes",
        null,
        (dir) => {
          documents(dir, 1, "Another title", { registry: ["g1", "g2"] });
          cut(dir, "9.8.2");
        },
      ],
      [
        "a patch release that drops the authoring schema's gear list",
        /patch release 9\.8\.2 changes/,
        (dir) => {
          documents(dir, 1, "Another title", { gear: null });
          cut(dir, "9.8.2");
        },
      ],
      [
        "a patch release whose gear list is not the registry's",
        /patch release 9\.8\.2 changes/,
        (dir) => {
          documents(dir, 1, "Another title", { gear: ["x"] });
          cut(dir, "9.8.2");
        },
      ],
      [
        "a patch release that changes a rule kept in wording",
        /patch release 9\.8\.2 changes/,
        (dir) => {
          documents(dir, 1, "Another title", { wordingRule: 8 });
          cut(dir, "9.8.2");
        },
      ],
      [
        "a checkout behind the tag of its cut",
        null,
        (dir) => {
          documents(dir, 1, "A third title");
          cut(dir, "9.8.2");
          commit(dir);
          put(dir, "tools/other.mjs", "y");
          commit(dir);
          git(dir, "tag", "9.8.2");
          git(dir, "checkout", "-q", "HEAD~1");
        },
      ],
      [
        "a patch release of an unfrozen one that changes a rule",
        /patch release 9\.7\.1 changes/,
        (dir) => {
          documents(dir, 2);
          cut(dir, "9.7.1");
        },
      ],
    ];
    return all.map(([label, want, change], i) => {
      const dir = join(top, `probe-${i}`);
      cpSync(base, dir, { recursive: true });
      change(dir);
      const findings = releaseFindings(dir, unfrozen);
      const right =
        want === null
          ? findings.length === 0
          : findings.some((finding) => want.test(finding));
      return { label, right, findings };
    });
  } finally {
    rmSync(top, { recursive: true, force: true });
  }
}
