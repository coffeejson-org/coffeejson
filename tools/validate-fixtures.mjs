#!/usr/bin/env node
// Validates the CoffeeJSON schema and everything that claims to conform to it:
//   1. the schema itself compiles (JSON Schema draft 2020-12);
//   2. every fixtures/valid/*.json document validates;
//   3. every fixtures/invalid/*.json document is rejected, and for the reason
//      its fixtures/README.md row states;
//   4. every fenced ```json block in README.md, docs/**/*.md and
//      plugins/**/*.md that is a complete document (parses, and carries a
//      "coffeejson" member) validates. Fragments and pseudo-JSON blocks are
//      skipped;
//   5. every bare number in the schema is on the roster that says what its
//      magnitude means;
//   6. every path, section and manifest the agent skills in plugins/ name
//      holds;
//   7. the changelog declares the version bump that the documents need, the
//      ones at the newest released format and the ones here;
//   8. every release in spec/ holds the bytes that spec/SHA256SUMS recorded,
//      and every format tag is a release in spec/ or one from before it.
//   9. every round-trip vector in fixtures/round-trip/ survives the writers
//      @coffeejson/core has, and fails a writer that emits grams for it.
//  10. every repair vector in fixtures/repair/ reads as its stated document, or
//      is refused for its stated reason.
//  11. every warning vector in fixtures/warning/ draws a warning from
//      @coffeejson/core at each place it names, and at no other.
// Exits non-zero on any unexpected result.

import { execFile } from "node:child_process";
import {
  existsSync,
  globSync,
  lstatSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { inflateSync } from "node:zlib";
import { bareNumberFindings } from "./check-bare-numbers.mjs";
import {
  declaredReasons,
  leafOf,
  reasonMatches,
} from "./check-fixture-reasons.mjs";
import {
  AUTHORING_SCHEMA_PATH,
  builtCore,
  SCHEMA_PATH,
  schemaCompiler,
} from "./compile-schema.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));

const ajv = schemaCompiler();
const validate = ajv.compile(JSON.parse(readFileSync(SCHEMA_PATH, "utf8")));

// A passing check is one of its section's count, and prints its own line with
// `--verbose`. A failure prints where it happens and again at the end, where a
// reader who sees only the last lines finds it.
const verbose = process.argv.includes("--verbose");
let checked = 0;
let warnings = 0;
const failed = [];
let current;
const closeSection = () => {
  if (current === undefined || verbose) return;
  const ran = checked - current.checked;
  const broken = failed.length - current.failed;
  console.log(
    broken === 0
      ? `  ok  ${current.title} (${ran})`
      : `FAIL  ${current.title} (${broken} of ${ran})`,
  );
};
const section = (title) => {
  closeSection();
  if (verbose) console.log(`${current === undefined ? "" : "\n"}${title}`);
  current = { title, checked, failed: failed.length };
};
const ok = (label) => {
  checked++;
  if (verbose) console.log(`  ok  ${label}`);
};
const warn = (label, detail) => {
  checked++;
  warnings++;
  console.error(`warn  ${label}`);
  if (detail) console.error(detail.replace(/^/gm, "      "));
};
const fail = (label, detail) => {
  checked++;
  failed.push(label);
  console.error(`FAIL  ${label}`);
  if (detail) console.error(detail.replace(/^/gm, "      "));
};
const errorText = () =>
  (validate.errors ?? [])
    .map((e) => `${e.instancePath || "/"} ${e.message}`)
    .join("\n");

const jsonFiles = (dir) =>
  readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => join(dir, f));

section("fixtures/valid — every document must validate");
for (const file of jsonFiles(join(root, "fixtures", "valid"))) {
  const doc = JSON.parse(readFileSync(file, "utf8"));
  validate(doc)
    ? ok(relative(root, file))
    : fail(relative(root, file), errorText());
}

section(
  "fixtures/invalid — every document must be rejected, for its stated reason",
);
const declaredReason = declaredReasons(
  readFileSync(join(root, "fixtures", "README.md"), "utf8"),
);
for (const file of jsonFiles(join(root, "fixtures", "invalid"))) {
  const name = relative(root, file);
  const doc = JSON.parse(readFileSync(file, "utf8"));
  if (validate(doc)) {
    fail(name, "validated, but this fixture must be rejected");
    continue;
  }
  // Rejected is half the claim. A fixture that some other rule now catches
  // first has stopped exercising its subject, and nothing else here would say so.
  const declared = declaredReason.get(basename(file));
  if (declared === undefined) {
    fail(name, "no `Fails on` cell in the fixtures/README.md invalid table");
  } else if (reasonMatches(declared, validate.errors)) {
    ok(`${name} — ${declared}`);
  } else {
    const got = [
      ...new Set(validate.errors.map((e) => `${e.keyword}:${leafOf(e)}`)),
    ];
    fail(name, `rejected, but not on \`${declared}\` — got ${got.join(", ")}`);
  }
}

section("recipes/ — every corpus document must validate");
const recipesDir = join(root, "recipes");
const recipeFiles = jsonFiles(recipesDir).filter(
  (f) => basename(f) !== "catalog.json",
);
for (const file of recipeFiles) {
  const doc = JSON.parse(readFileSync(file, "utf8"));
  validate(doc)
    ? ok(relative(root, file))
    : fail(relative(root, file), errorText());
}

section("recipes/catalog.json — entries and files match 1:1");
const catalog = JSON.parse(
  readFileSync(join(recipesDir, "catalog.json"), "utf8"),
);
const catalogSlugs = new Set(catalog.recipes.map((r) => r.slug));
const fileSlugs = new Set(recipeFiles.map((f) => basename(f, ".json")));
for (const slug of catalogSlugs)
  fileSlugs.has(slug)
    ? ok(`catalog → ${slug}.json`)
    : fail(`catalog → ${slug}.json`, "no such file");
for (const slug of fileSlugs)
  catalogSlugs.has(slug)
    ? ok(`${slug}.json → catalog`)
    : fail(`${slug}.json → catalog`, "no catalog entry");

section(
  "step schedules — `at_s` and `to_water` never go backwards in array order",
);
// Recipe § Step object: a producer SHOULD emit both non-decreasing, and a consumer
// may not reorder to repair one that does not — so a backwards corpus document
// would publish a schedule no conformant reader can fix.
const firstMagnitude = (m) => {
  if (typeof m !== "object" || m === null) return null;
  for (const key of ["value", "max", "min"])
    if (typeof m[key] === "number") return m[key];
  return null;
};
const scheduleBreaks = (doc) => {
  const breaks = [];
  for (const [r, recipe] of (Array.isArray(doc.recipes)
    ? doc.recipes
    : []
  ).entries()) {
    const last = { at_s: null, to_water: null };
    for (const [i, step] of (Array.isArray(recipe.steps)
      ? recipe.steps
      : []
    ).entries()) {
      if (typeof step !== "object" || step === null) continue;
      const seen = {
        at_s: typeof step.at_s === "number" ? step.at_s : null,
        to_water: firstMagnitude(step.to_water),
      };
      for (const field of ["at_s", "to_water"]) {
        if (seen[field] === null) continue;
        if (last[field] !== null && seen[field] < last[field])
          breaks.push(
            `recipes[${r}].steps[${i}] ${field} ${seen[field]} follows ${last[field]}`,
          );
        last[field] = seen[field];
      }
    }
  }
  return breaks;
};
for (const file of [
  ...recipeFiles,
  ...jsonFiles(join(root, "fixtures", "valid")),
]) {
  const breaks = scheduleBreaks(JSON.parse(readFileSync(file, "utf8")));
  breaks.length === 0
    ? ok(`schedule ${relative(root, file)}`)
    : fail(`schedule ${relative(root, file)}`, breaks.join("\n"));
}

const {
  earlierMinorFindings,
  formatVersionOf,
  openingFindings,
  releasedMinors,
} = await import("./check-versions.mjs");
const [currentFormat, ...earlierFormats] = releasedMinors(
  readFileSync(join(root, "CHANGELOG.md"), "utf8"),
);
section("recipes/ — every corpus document declares the current format");
for (const file of recipeFiles) {
  const label = `${relative(root, file)} declares ${currentFormat}`;
  const declared = JSON.parse(readFileSync(file, "utf8")).coffeejson;
  declared === currentFormat
    ? ok(label)
    : fail(label, `declares ${JSON.stringify(declared)}`);
}

section(
  "format version — the package and every chapter's opening state the newest released minor",
);
const packageFormat = formatVersionOf(
  readFileSync(join(root, "packages/core/src/version.ts"), "utf8"),
);
packageFormat === currentFormat
  ? ok(`FORMAT_VERSION is ${currentFormat}`)
  : fail(
      `FORMAT_VERSION is ${currentFormat}`,
      `is ${JSON.stringify(packageFormat)}; move packages/core/src/version.ts with the changelog heading`,
    );
const chapters = readdirSync(join(root, "docs/spec")).filter((f) =>
  f.endsWith(".md"),
);
for (const name of chapters) {
  const text = readFileSync(join(root, "docs/spec", name), "utf8");
  const problems = openingFindings(name, text, currentFormat);
  problems.length === 0
    ? ok(`docs/spec/${name} opens on ${currentFormat}`)
    : fail(`docs/spec/${name} opens on ${currentFormat}`, problems.join("\n"));
}
for (const [label, text] of [
  ["an opening that names no version", "# T\n\nProse.\n\n## Next\n\nv9.9\n"],
  ["an opening on an older minor", "# T\n\nPart of v0.9.\n\n## Next\n"],
  ["a bold patch version", "# T\n\nv9.9, version **0.9.0**.\n\n## Next\n"],
  [
    "a document that the opening shows",
    '# T\n\nv9.9\n\n```json\n{ "coffeejson": "0.9" }\n```\n\n## Next\n',
  ],
])
  openingFindings("probe", text, "9.9").length > 0
    ? ok(`opening probe: ${label} is caught`)
    : fail(`opening probe: ${label} is caught`, "no finding");
openingFindings("probe", "# T\n\nPart of v9.9.\n\n## Next\n\nv0.9\n", "9.9")
  .length === 0
  ? ok("opening probe: a version after the first section is out of scope")
  : fail("opening probe: a version after the first section is out of scope");

const scannedRoots = [
  "README.md",
  "fixtures/README.md",
  "packages/core/README.md",
  "apps/site/index.html",
  "docs",
  "packages/core/src",
  "apps/site/src",
];
const textUnder = (path) => {
  const full = join(root, path);
  return statSync(full).isDirectory()
    ? readdirSync(full)
        .filter((entry) => entry !== ".DS_Store" && entry !== "generated")
        .flatMap((entry) => textUnder(`${path}/${entry}`))
    : /\.(md|mjs|ts|tsx|json|html)$/.test(path)
      ? [[path, readFileSync(full, "utf8")]]
      : [];
};
const scanned = new Map(scannedRoots.flatMap(textUnder));
const earlierProblems = earlierMinorFindings({
  files: scanned,
  earlier: earlierFormats,
});
for (const problem of earlierProblems) fail("earlier minor", problem);
if (earlierProblems.length === 0)
  ok(`no file states an earlier minor than ${currentFormat}`);
const probeScan = (files, allowed = []) =>
  earlierMinorFindings({
    files: new Map(Object.entries(files)),
    earlier: ["9.8"],
    allowed,
  });
for (const [label, want, files, allowed] of [
  ["a sentence on the older minor", 1, { a: "No registry in v9.8." }],
  ["a quoted older minor", 1, { a: 'declares `"9.8"`' }],
  ["a decimal range, which needs an allowed line", 1, { a: "near 9.8–9.9" }],
  ["a patch version", 0, { a: "as in 9.8.1" }],
  ["a file name or path", 0, { a: "schema-9.8.json and /schema/9.8" }],
  ["a longer number", 0, { a: "9.80 and 19.8" }],
  [
    "an allowed line",
    0,
    { a: "added in 9.8, such as" },
    [{ file: "a", text: "added in 9.8" }],
  ],
  [
    "an allowed line that is gone",
    1,
    { a: "nothing" },
    [{ file: "a", text: "added in 9.8" }],
  ],
])
  probeScan(files, allowed).length === want
    ? ok(`earlier-minor probe: ${label}`)
    : fail(
        `earlier-minor probe: ${label}`,
        `wanted ${want} findings, got ${JSON.stringify(probeScan(files, allowed))}`,
      );

section("version bump — the changelog declares what the documents need");
const { bumpFindings, releasedTree, workingTree } = await import(
  "./check-bump.mjs"
);
const changelogNow = readFileSync(join(root, "CHANGELOG.md"), "utf8");
const treeNow = workingTree(root);
try {
  const released = releasedTree(root);
  const label = `the changes since ${released.version} fit the changelog`;
  const problems = bumpFindings(released, treeNow, changelogNow);
  problems.length === 0 ? ok(label) : fail(label, problems.join("\n"));
} catch (err) {
  fail("the newest released format can be read", err.message);
}

section(
  "spec/ — each release is frozen once, and stays the bytes it was cut as",
);
const {
  formatTags,
  frozenFiles,
  frozenFindings,
  frozenTree,
  gitRuns,
  readWorkingTree,
  recordWith,
  tagOf,
  UNFROZEN,
  versionOf,
} = await import("./cut-spec.mjs");
const {
  cutFindings,
  lostLines,
  patchFindings,
  releaseFindings,
  tagFindings,
  versionsOf,
} = await import("./check-spec.mjs");
let frozen = new Map();
let releaseProblems;
const runsBefore = gitRuns();
try {
  frozen = frozenTree(root);
  releaseProblems = releaseFindings(root);
} catch (err) {
  releaseProblems = [err.message];
}
for (const problem of releaseProblems) fail("frozen release", problem);
if (releaseProblems.length === 0)
  ok(
    `${versionsOf(frozen).length} releases and ${frozen.size} files match spec/SHA256SUMS and the format tags`,
  );
// Two for the tags, and two for each tag's tree. One run for each file made
// these checks most of the harness.
const runsAllowed = 2 + 2 * (versionsOf(frozen).length + UNFROZEN.size + 1);
const runsTaken = gitRuns() - runsBefore;
runsTaken <= runsAllowed
  ? ok("the release checks read each tag's tree once")
  : fail(
      "the release checks read each tag's tree once",
      `${runsTaken} runs of git, where ${runsAllowed} are enough`,
    );
// The list is closed: a release that joined it would never be frozen.
[...UNFROZEN].flat().join(" ") ===
"1.0 ec2033aa4031914614eb7d62129b38d8b3149df5 1.1 65b510ed197203294b38b30994339104025b8e31"
  ? ok("no release but 1.0 and 1.1 is unfrozen")
  : fail(
      "no release but 1.0 and 1.1 is unfrozen",
      [...UNFROZEN].flat().join(" "),
    );
const newestRelease = versionOf(
  changelogNow.match(/^## \[(\d+\.\d+(?:\.\d+)?)\]/m)?.[1] ?? "",
);
const tagged = formatTags(root);
const pending = tagged.includes(tagOf(newestRelease))
  ? undefined
  : newestRelease;
const untagged = versionsOf(frozen).filter(
  (version) => version !== pending && !tagged.includes(tagOf(version)),
);
untagged.length === 0
  ? ok("each directory in spec/ is a tagged release, or the one being cut")
  : fail(
      "each directory in spec/ is a tagged release, or the one being cut",
      untagged.join(", "),
    );
// A release that is not tagged yet can be cut again, so it is held to the tree.
if (pending !== undefined) {
  const stale = cutFindings(
    pending,
    "the working tree",
    frozenFiles(pending, readWorkingTree(root)),
    frozen,
  );
  stale.length === 0
    ? ok(`spec/${pending}/ is what the working tree cuts to`)
    : fail("the release being cut", stale.join("\n"));
}
const { releaseProbes } = await import("./probe-spec.mjs");
try {
  const probes = releaseProbes();
  probes.length === 20
    ? ok("20 release probes ran")
    : fail("20 release probes ran", `${probes.length} ran`);
  for (const { label, right, findings } of probes)
    right
      ? ok(`release probe: ${label}`)
      : fail(`release probe: ${label}`, JSON.stringify(findings));
} catch (err) {
  fail("release probes", err.message);
}
const expectFindings = (label, want, findings) =>
  findings.length === want
    ? ok(`frozen probe: ${label}`)
    : fail(`frozen probe: ${label}`, JSON.stringify(findings));
const probeAt = (...tags) =>
  new Map(tags.map(([tag, commit, cuts]) => [tag, { commit, cuts }]));
const before = new Map([["9.7", "a"]]);
const inTag = ["9.7", "a", false];
for (const [label, want, at, versions] of [
  ["an unfrozen tag and no directory", 0, [inTag], []],
  ["an unfrozen tag, a frozen one", 0, [inTag, ["9.8", "b", true]], ["9.8.0"]],
  ["an unfrozen tag that moved", 1, [["9.7", "b", false]], []],
  ["an unfrozen tag that is gone", 1, [], []],
  ["an unfrozen tag that holds the cut tool", 1, [["9.7", "a", true]], []],
  ["an unfrozen release with a directory", 1, [inTag], ["9.7.0"]],
  ["a patch tag of an unfrozen minor", 1, [inTag, ["9.7.1", "b", false]], []],
  ["a tag with no cut", 1, [inTag, ["9.8", "b", true]], []],
])
  expectFindings(label, want, tagFindings(probeAt(...at), versions, before));
expectFindings(
  "a patch release with another rule",
  1,
  patchFindings(["9.8.0", "9.8.1"], (version) => version),
);
expectFindings(
  "a patch release with the same rules",
  0,
  patchFindings(["9.8.0", "9.8.1"], () => ({})),
);
expectFindings(
  "a patch release with none before it",
  1,
  patchFindings(["9.8.2"], (version) => (version === "9.8.2" ? {} : undefined)),
);
expectFindings("a recorded line that is gone", 1, lostLines("a\nb\n", "b\n"));
const probeCut = new Map([["a.md", "text"]]);
for (const [label, want, files] of [
  ["a directory that is its cut", 0, [["9.8.0/a.md", "text"]]],
  ["a directory that is not its cut", 1, [["9.8.0/a.md", "texT"]]],
  [
    "a file that no cut makes",
    1,
    [
      ["9.8.0/a.md", "text"],
      ["9.8.0/b.md", ""],
    ],
  ],
])
  expectFindings(
    label,
    want,
    cutFindings("9.8.0", "tag 9.8", probeCut, new Map(files)),
  );
const probeId = (id) => `{ "$id": "https://coffeejson.org/spec/${id}" }`;
const probeFrozen = new Map([
  ["9.8.0/a.md", "text"],
  ["9.8.0/schema.json", probeId("9.8.0/schema.json")],
]);
const probeRecord = recordWith(
  "",
  "9.8.0",
  [...probeFrozen].map(([path, text]) => [path.slice(6), text]),
);
for (const [label, want, files, lines] of [
  ["an unchanged release", 0, probeFrozen, probeRecord],
  [
    "a changed file",
    1,
    new Map([...probeFrozen, ["9.8.0/a.md", "texT"]]),
    probeRecord,
  ],
  [
    "a file with no line",
    1,
    new Map([...probeFrozen, ["9.8.0/b.md", ""]]),
    probeRecord,
  ],
  ["a line with no file", 1, new Map([...probeFrozen].slice(1)), probeRecord],
  [
    "a file recorded twice",
    1,
    probeFrozen,
    `${"0".repeat(64)}  9.8.0/a.md\n${probeRecord}`,
  ],
  [
    "a schema that carries another $id",
    1,
    new Map([["9.8.0/schema.json", probeId("9.9.0/schema.json")]]),
    recordWith("", "9.8.0", [["schema.json", probeId("9.9.0/schema.json")]]),
  ],
  [
    "a cut that leaves an older version's lines as recorded",
    1,
    new Map([
      ["9.7.0/a.md", "edited"],
      ["9.8.0/a.md", "new"],
    ]),
    recordWith(recordWith("", "9.7.0", [["a.md", "cut"]]), "9.8.0", [
      ["a.md", "new"],
    ]),
  ],
])
  expectFindings(label, want, frozenFindings(files, lines));

// Each probe changes a copy of the schema under test, released as 9.8.
const bumpProbe = ({ change, top, states, invalid = [], wasInvalid = [] }) => {
  const doc = (recipe) => ({
    coffeejson: currentFormat,
    recipes: [
      {
        title: "T",
        method: "pour_over",
        coffee: { value: 15, unit: "gram" },
        water: { value: 250, unit: "gram" },
        ...recipe,
      },
    ],
  });
  const docs = (recipes) => recipes.map((r) => ["probe", doc(r)]);
  const schema = structuredClone(treeNow.schema);
  change(schema.$defs);
  return bumpFindings(
    {
      version: "9.8",
      schema: treeNow.schema,
      valid: docs([{ notes: "N" }]),
      invalid: docs(wasInvalid),
    },
    { schema, valid: docs(states ? [states] : []), invalid: docs(invalid) },
    `# Changelog\n\n## [${top}]\n\n## [9.8] — 2000-01-01\n`,
  );
};
const breakNotes = (d) => {
  d.recipe.properties.notes.type = "number";
};
const addField = (d) => {
  d.recipe.properties.probe = { type: "string" };
};
const tighten = (d) => {
  d.recipe.properties.steps.minItems = 1;
};
// The closed copy refuses an empty array too, and it is still a correction.
const noSteps = [{ steps: [] }];
for (const [label, want, probe] of [
  [
    "a released document that is now rejected waits for a major",
    /today's schema rejects/,
    { change: breakNotes, top: "Unreleased" },
  ],
  ["a break passes with a major", null, { change: breakNotes, top: "10.0" }],
  [
    "a member that is gone waits for a major",
    /member that is gone/,
    {
      change: (d) => {
        delete d.recipe.properties.notes;
      },
      top: "9.9",
    },
  ],
  [
    "a document the released format does not define needs a minor",
    /does not define/,
    { change: addField, top: "9.8.1", states: { probe: "p" } },
  ],
  [
    "an added field that no document states needs a minor",
    /no document shows/,
    { change: addField, top: "9.8.1" },
  ],
  [
    "a released invalid fixture that now passes waits for a major",
    /now passes/,
    {
      change: (d) => {
        delete d.recipe.properties.title.pattern;
      },
      top: "9.9",
      wasInvalid: [{ title: " " }],
    },
  ],
  [
    "a correction the changelog does not name fails",
    /does not name/,
    { change: tighten, top: "9.9", invalid: noSteps },
  ],
  [
    "a correction named under Corrected passes with a minor",
    null,
    {
      change: tighten,
      top: "9.9]\n\n### Corrected\n\n- `probe`\n\n## [9.8.1",
      invalid: noSteps,
    },
  ],
  [
    "a named correction needs a minor",
    /is a correction/,
    {
      change: tighten,
      top: "9.8.1]\n\n### Corrected\n\n- `probe`\n\n## [9.8.1",
      invalid: noSteps,
    },
  ],
  [
    "the invalid fixture of an added field is not a correction",
    null,
    { change: addField, top: "Unreleased", invalid: [{ probe: 1 }] },
  ],
  [
    "a trap vocabulary that grows waits for a major, and an optional unit does not",
    /: basis, coffee unit, water unit, yield unit, which/,
    {
      change: (d) => {
        d.recipe.properties.basis.enum.push("probe");
        d.massMeasurement.properties.unit.enum.push("probe");
        d.waterMeasurement.properties.unit.enum.push("probe");
        d.tempMeasurement.properties.unit.enum.push("probe");
      },
      top: "9.9",
    },
  ],
  [
    "new wording and a deprecated field pass with a patch",
    null,
    {
      change: (d) => {
        Object.assign(d.recipe.properties.notes, {
          deprecated: true,
          description: "Reworded.",
        });
      },
      top: "9.8.1",
    },
  ],
]) {
  const found = bumpProbe(probe);
  (
    want === null
      ? found.length === 0
      : found.length === 1 && want.test(found[0])
  )
    ? ok(`bump probe: ${label}`)
    : fail(`bump probe: ${label}`, `got ${JSON.stringify(found)}`);
}

// Both documents on the transport page are read back from what carries them,
// not held to the current minor: a printed URL and a scan vector are fixed
// bytes, and moving the document alone would make the page describe neither.
section(
  "transport examples — each document is what its URL or scan vector carries",
);
const transportMd = readFileSync(join(root, "docs/transport.md"), "utf8");
const carriedDocs = [
  ...[...transportMd.matchAll(/\?d=([A-Za-z0-9_-]{20,})/g)].flatMap(
    ([, payload]) => {
      try {
        return [JSON.parse(Buffer.from(payload, "base64url").toString("utf8"))];
      } catch {
        return []; // a compressed or truncated illustration
      }
    },
  ),
  ...JSON.parse(
    readFileSync(join(root, "fixtures/transport/scan-vectors.json"), "utf8"),
  ).vectors.map((v) => v.document),
];
for (const [i, m] of [
  ...transportMd.matchAll(/```json\n([\s\S]*?)```/g),
].entries()) {
  let doc;
  try {
    doc = JSON.parse(m[1]);
  } catch {
    continue; // a fragment, which the examples check counts as skipped
  }
  carriedDocs.some((d) => isDeepStrictEqual(d, doc))
    ? ok(`docs/transport.md block ${i + 1} is carried as printed`)
    : fail(
        `docs/transport.md block ${i + 1} is carried as printed`,
        "no URL on the page and no scan vector decodes to this document",
      );
}

section("markdown examples — every complete ```json document must validate");
const mdFiles = (dir) => {
  const out = [];
  for (const entry of readdirSync(dir)) {
    if (entry.startsWith(".") || entry === "node_modules") continue;
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) out.push(...mdFiles(p));
    else if (entry.endsWith(".md")) out.push(p);
  }
  return out;
};
let skipped = 0;
// The spec's examples are what an implementer copies into an exporter, so they
// declare the current format version; a document about 1.0 is a fixture's job.
const declaresCurrent = (file) =>
  file === join(root, "README.md") ||
  file.startsWith(join(root, "docs", "spec") + sep);
for (const file of [
  join(root, "README.md"),
  ...mdFiles(join(root, "docs")).sort(),
  ...mdFiles(join(root, "plugins")).sort(),
]) {
  const md = readFileSync(file, "utf8");
  let index = 0;
  for (const m of md.matchAll(/```json\n([\s\S]*?)```/g)) {
    index++;
    const label = `${relative(root, file)} block ${index}`;
    let doc;
    try {
      doc = JSON.parse(m[1]);
    } catch {
      skipped++; // fragment or illustrative pseudo-JSON
      continue;
    }
    if (
      typeof doc !== "object" ||
      doc === null ||
      Array.isArray(doc) ||
      !("coffeejson" in doc)
    ) {
      skipped++; // valid JSON, but not a CoffeeJSON document
      continue;
    }
    validate(doc) ? ok(label) : fail(label, errorText());
    if (declaresCurrent(file))
      doc.coffeejson === currentFormat
        ? ok(`${label} declares ${currentFormat}`)
        : fail(
            `${label} declares ${currentFormat}`,
            `declares ${JSON.stringify(doc.coffeejson)}`,
          );
  }
}

section(
  "authoring schema — generated, drift-free, and strict where the runtime is open",
);
const { renderAuthoringSchema, buildAuthoringSchema } = await import(
  "./gen-authoring-schema.mjs"
);
const runtime = JSON.parse(readFileSync(SCHEMA_PATH, "utf8"));
readFileSync(AUTHORING_SCHEMA_PATH, "utf8") === renderAuthoringSchema(runtime)
  ? ok("authoring schema matches its generator (no drift)")
  : fail(
      "authoring schema matches its generator (no drift)",
      "regenerate: node tools/gen-authoring-schema.mjs",
    );
const validateAuthoring = ajv.compile(buildAuthoringSchema(runtime));

// Whether an id is in the registry is a lookup against registries/gear.json, so
// no rule of the schema names one, and a registry change leaves the schema alone.
JSON.stringify(validateAuthoring.schema.$defs.gear).includes('"enum"')
  ? fail(
      "authoring schema lists no gear id",
      "$defs.gear carries an enum: the registry is the list",
    )
  : ok("authoring schema lists no gear id");
for (const [what, brewer] of [
  [
    "an id no registry has yet carried",
    { id: "brand-new-dripper", label: "Brand New Dripper" },
  ],
  [
    "a registered id with brand and model",
    { id: "hario-v60", brand: "Hario", model: "V60" },
  ],
]) {
  const doc = {
    coffeejson: "1.0",
    recipes: [
      {
        title: "x",
        coffee: { value: 15, unit: "gram" },
        water: { value: 250, unit: "gram" },
        brewer,
      },
    ],
  };
  validateAuthoring(doc)
    ? ok(`authoring probe: ${what} passes the bare authoring schema`)
    : fail(
        `authoring probe: ${what} passes the bare authoring schema`,
        JSON.stringify(validateAuthoring.errors),
      );
}

// The bundled gear labels are generated, and no other check compares them to the
// registry. A stale map renders the old name — or a raw slug for a new entry.
const { renderGearLabels } = await import("./gen-gear-labels.mjs");
readFileSync(join(root, "packages/core/src/gear-labels.ts"), "utf8") ===
renderGearLabels(
  JSON.parse(readFileSync(join(root, "registries/gear.json"), "utf8")).gear,
).out
  ? ok("bundled gear labels match the registry (no drift)")
  : fail(
      "bundled gear labels match the registry (no drift)",
      "regenerate: node tools/gen-gear-labels.mjs",
    );

// Fixtures that exist to prove RUNTIME leniency are exempt from the strict pass.
const authoringExempt = new Map([
  ["forward-compat-unknown-fields.json", "unknown members are its purpose"],
  ["newer-minor-version.json", "future-field probe is its purpose"],
  [
    "forward-compat-unknown-registry-values.json",
    "unknown registry values and unknown members are its purpose",
  ],
  ["images-empty.json", "pins that empty = absent at runtime"],
]);
for (const file of [
  ...jsonFiles(join(root, "fixtures", "valid")),
  ...recipeFiles,
]) {
  const name = basename(file);
  if (authoringExempt.has(name)) {
    if (verbose)
      console.log(
        `  --  ${relative(root, file)} (exempt: ${authoringExempt.get(name)})`,
      );
    continue;
  }
  const doc = JSON.parse(readFileSync(file, "utf8"));
  validateAuthoring(doc)
    ? ok(`authoring ${relative(root, file)}`)
    : fail(
        `authoring ${relative(root, file)}`,
        (validateAuthoring.errors ?? [])
          .map((e) => `${e.instancePath || "/"} ${e.message}`)
          .join("\n"),
      );
}

// A typo'd optional field must fail authoring while passing the open runtime schema.
const typoProbe = {
  coffeejson: "1.0",
  recipes: [
    {
      title: "x",
      coffee: { value: 15, unit: "gram" },
      water: { value: 250, unit: "gram" },
      watter_temp: { value: 93, unit: "celsius" },
    },
  ],
};
validate(typoProbe)
  ? ok("typo probe accepted by the open runtime schema")
  : fail("typo probe accepted by the open runtime schema", errorText());
validateAuthoring(typoProbe)
  ? fail(
      "typo probe rejected by the authoring schema",
      "validated, but watter_temp must be caught",
    )
  : ok("typo probe rejected by the authoring schema");

// Run through the command, not the schema, because the skills name the command
// and a flag it ignored would pass a misspelled key.
const probeDir = mkdtempSync(join(tmpdir(), "coffeejson-"));
const probeFile = join(probeDir, "typo.json");
writeFileSync(probeFile, JSON.stringify(typoProbe));
const minimal = join(root, "fixtures", "valid", "minimal.json");
const lint = (...args) =>
  new Promise((done) =>
    execFile(
      process.execPath,
      [join(root, "tools", "validate-doc.mjs"), ...args],
      (err) => done(err === null ? 0 : err.code),
    ),
  );
const lintProbes = [
  ["validate:doc accepts the typo probe", 0, [probeFile]],
  [
    "validate:doc --authoring accepts a valid document",
    0,
    ["--authoring", minimal],
  ],
  [
    "validate:doc --authoring rejects it after one it accepts",
    1,
    ["--authoring", minimal, probeFile],
  ],
];
const lintExits = await Promise.all(
  lintProbes.map(([, , args]) => lint(...args)),
);
for (const [i, [label, want]] of lintProbes.entries())
  lintExits[i] === want
    ? ok(label)
    : fail(label, `expected exit ${want}, got ${lintExits[i]}`);
rmSync(probeDir, { recursive: true });

// The reserved vendor member is admitted by name at every depth, not only on the
// top-level entities, because the runtime schema accepts it anywhere and a lint
// that disagreed would reject a conforming document. Admitting it must not weaken
// the lint, so a typo beside `ext` in the same object still fails.
const vendorTypoProbe = {
  coffeejson: "1.0",
  beans: [
    {
      name: "Kirinyaga AA",
      roaster: { name: "Example Roastery" },
      ext: { "app.example": { shelf: "top" } },
      roaster_note: "Blackcurrant, cane sugar",
    },
  ],
};
validate(vendorTypoProbe)
  ? ok(
      "a typo beside the vendor member stays valid at runtime (objects are open)",
    )
  : fail(
      "a typo beside the vendor member stays valid at runtime (objects are open)",
      errorText(),
    );
validateAuthoring(vendorTypoProbe)
  ? fail(
      "authoring still catches a typo beside the vendor member",
      "validated, but roaster_note must be caught",
    )
  : ok("authoring still catches a typo beside the vendor member");

// A localization carries wording, never data: a quantity smuggled into one states
// a different recipe under a language tag. The runtime schema stays open, because
// a later minor may add a text member.
const localizedDose = {
  coffeejson: "1.0",
  recipes: [
    {
      title: "4:6メソッド",
      lang: "ja",
      coffee: { value: 20, unit: "gram" },
      water: { value: 300, unit: "gram" },
      localizations: {
        en: { title: "4:6 Method", coffee: { value: 18, unit: "gram" } },
      },
    },
  ],
};
validate(localizedDose)
  ? ok(
      "a localization carrying a quantity stays valid at runtime (objects are open)",
    )
  : fail(
      "a localization carrying a quantity stays valid at runtime (objects are open)",
      errorText(),
    );
validateAuthoring(localizedDose)
  ? fail(
      "authoring refuses a quantity inside a localization",
      "validated, but a per-locale dose is a different recipe",
    )
  : ok("authoring refuses a quantity inside a localization");

// The reserved vendor member is admitted on the entities the specification
// defines, and an overlay of one is not such an entity. `ext` is not wording,
// so it is refused here for the same reason a dose is.
const localizedExt = {
  coffeejson: "1.0",
  recipes: [
    {
      title: "4:6メソッド",
      lang: "ja",
      coffee: { value: 20, unit: "gram" },
      water: { value: 300, unit: "gram" },
      localizations: {
        en: { title: "4:6 Method", ext: { "app.example": { tone: "casual" } } },
      },
    },
  ],
};
validate(localizedExt)
  ? ok(
      "the reserved vendor member inside a localization stays valid at runtime",
    )
  : fail(
      "the reserved vendor member inside a localization stays valid at runtime",
      errorText(),
    );
validateAuthoring(localizedExt)
  ? fail(
      "authoring refuses the reserved vendor member inside a localization",
      "validated, but a localization carries wording only",
    )
  : ok("authoring refuses the reserved vendor member inside a localization");

// Adding a second bean silently unlinks every recipe in a working bag-to-brew
// document — legal at runtime, and almost always a producer mistake.
const recipe = (extra) => ({
  title: "x",
  coffee: { value: 15, unit: "gram" },
  water: { value: 250, unit: "gram" },
  ...extra,
});
const bean = (id) => ({ id, name: id, roaster: { name: "Bench Roasters" } });
const unlinkedInMultiBean = {
  coffeejson: "1.0",
  beans: [bean("a"), bean("b")],
  recipes: [recipe({})],
};
validate(unlinkedInMultiBean)
  ? ok("an unreferenced recipe in a multi-bean document stays valid at runtime")
  : fail(
      "an unreferenced recipe in a multi-bean document stays valid at runtime",
      errorText(),
    );
validateAuthoring(unlinkedInMultiBean)
  ? fail(
      "authoring flags an unreferenced recipe once a document carries several beans",
      "validated, but co-location no longer associates anything here",
    )
  : ok(
      "authoring flags an unreferenced recipe once a document carries several beans",
    );

// The two shapes the rule must NOT touch: a referenced recipe in a multi-bean
// document, and the bag-to-brew case the whole format is built around.
const referencedInMultiBean = {
  coffeejson: "1.0",
  beans: [bean("a"), bean("b")],
  recipes: [recipe({ bean_ref: "a" })],
};
validateAuthoring(referencedInMultiBean)
  ? ok("authoring accepts a referenced recipe in a multi-bean document")
  : fail(
      "authoring accepts a referenced recipe in a multi-bean document",
      (validateAuthoring.errors ?? [])
        .map((e) => `${e.instancePath || "/"} ${e.message}`)
        .join("\n"),
    );
const bagToBrew = {
  coffeejson: "1.0",
  beans: [bean("a")],
  recipes: [recipe({})],
};
validateAuthoring(bagToBrew)
  ? ok(
      "authoring leaves bag-to-brew alone — one bean still associates by co-location",
    )
  : fail(
      "authoring leaves bag-to-brew alone — one bean still associates by co-location",
      (validateAuthoring.errors ?? [])
        .map((e) => `${e.instancePath || "/"} ${e.message}`)
        .join("\n"),
    );

section(
  "schema ↔ prose parity — field tables and vocabularies agree with the schema",
);
const { parityFindings } = await import("./check-spec-parity.mjs");
const specDoc = (name) =>
  readFileSync(join(root, "docs", "spec", name), "utf8");
const proseDocs = {
  envelope: specDoc("02-envelope.md"),
  recipe: specDoc("03-recipe.md"),
  bean: specDoc("04-bean.md"),
  tasting: specDoc("05-tasting.md"),
  vocabularies: specDoc("06-vocabularies.md"),
};
for (const { label, error } of parityFindings(runtime, proseDocs)) {
  error ? fail(`parity ${label}`, error) : ok(`parity ${label}`);
}

// Seeded drifts prove the parity layer fails when it should. Without them a green
// run proves nothing.
const probes = [
  [
    "a schema field the prose lacks is caught",
    (s) => {
      s.$defs.recipe.properties.ghost_field = { type: "string" };
    },
    null,
    (f) => f.label === "fields recipe" && f.error?.includes("ghost_field"),
  ],
  [
    "a schema enum value the prose still lists is caught",
    (s) => {
      s.$defs.method.enum = s.$defs.method.enum.filter((v) => v !== "moka");
    },
    null,
    (f) => f.label === "vocab `method`" && f.error?.includes("moka"),
  ],
  [
    "a renamed prose section fails loudly",
    null,
    (d) => ({
      ...d,
      recipe: d.recipe.replace("## Gear object", "## Gear thing"),
    }),
    (f) => f.label === "fields gear" && f.error?.includes("not found"),
  ],
  [
    "a schema field the tasting prose lacks is caught",
    (s) => {
      s.$defs.tasting.properties.ghost_field = { type: "string" };
    },
    null,
    (f) => f.label === "fields tasting" && f.error?.includes("ghost_field"),
  ],
  [
    "a perceived dimension the prose lacks is caught",
    (s) => {
      s.$defs.tasting.properties.perceived.properties.body = { type: "number" };
    },
    null,
    (f) => f.label === "fields perceived" && f.error?.includes("body"),
  ],
  [
    "a requiredness disagreement is caught",
    (s) => {
      s.$defs.party.required = [];
    },
    null,
    (f) => f.label === "required party.name" && f.error,
  ],
  [
    "a Type-cell disagreement is caught",
    null,
    (d) => ({
      ...d,
      bean: d.bean.replace(
        "| `process` | array of string (enum) |",
        "| `process` | string (enum) |",
      ),
    }),
    (f) =>
      f.label === "type bean.process" && f.error?.includes("schema says array"),
  ],
  [
    "a volume member the Measurement unit row omits is caught",
    (s) => {
      s.$defs.addition.properties.amount = {
        $ref: "#/$defs/waterMeasurement",
      };
    },
    null,
    (f) =>
      f.label === "units measurement volume" &&
      f.error?.includes("addition.amount"),
  ],
  [
    "a gear slot the vocabulary index omits is caught",
    (s) => {
      s.$defs.recipe.properties.kettle = { $ref: "#/$defs/gear" };
    },
    null,
    (f) =>
      f.label === "index used-by Gear registry" &&
      f.error?.includes("recipe.kettle"),
  ],
];
for (const [label, mutateSchema, mutateDocs, hit] of probes) {
  const schemaCopy = structuredClone(runtime);
  mutateSchema?.(schemaCopy);
  const docsCopy = mutateDocs ? mutateDocs(proseDocs) : proseDocs;
  parityFindings(schemaCopy, docsCopy).some(hit)
    ? ok(`parity probe: ${label}`)
    : fail(`parity probe: ${label}`, "seeded drift produced no finding");
}

section("schema coverage — the reference implementation names every wire key");
const { coverageFindings } = await import("./check-schema-coverage.mjs");
const coreTypes = readFileSync(
  join(root, "packages", "core", "src", "types.ts"),
  "utf8",
);
for (const { label, error } of coverageFindings(runtime, { ts: coreTypes }))
  error ? fail(`coverage ${label}`, error) : ok(`coverage ${label}`);

// Decoding skips an undeclared key in silence, so no other test here can fail on
// one — so these probes are the only proof that the coverage check does.
const ghosted = structuredClone(runtime);
ghosted.$defs.tasting.properties.ghost_key = { type: "string" };
coverageFindings(ghosted, { ts: coreTypes }).some((f) =>
  f.error?.includes("tasting.ghost_key"),
)
  ? ok("coverage probe: a schema key no type names is caught")
  : fail(
      "coverage probe: a schema key no type names is caught",
      "seeded key produced no finding",
    );
const orphaned = structuredClone(runtime);
orphaned.$defs.ghost_object = {
  type: "object",
  properties: { a: { type: "string" } },
};
coverageFindings(orphaned, { ts: coreTypes }).some((f) =>
  f.error?.includes("ghost_object.a"),
)
  ? ok("coverage probe: a new $def nobody mapped is reported, not skipped")
  : fail(
      "coverage probe: a new $def nobody mapped is reported, not skipped",
      "seeded $def produced no finding",
    );
// A key must be named on ITS OWN type, not merely appear somewhere in the file.
coverageFindings(runtime, {
  ts: coreTypes.replace(/export interface Bean\b/, "export interface NotBean"),
}).some((f) => f.error?.includes("bean.name"))
  ? ok(
      "coverage probe: a key named only on some other type does not count as read",
    )
  : fail(
      "coverage probe: a key named only on some other type does not count as read",
      "seeded rename produced no finding",
    );

section("documentation links — every relative link and #anchor resolves");
const { linkFindings, anchorsOf, servedRepoPath } = await import(
  "./check-doc-links.mjs"
);
const linkedMd = new Map(
  [
    join(root, "README.md"),
    join(root, "CONTRIBUTING.md"),
    join(root, "CHANGELOG.md"),
    join(root, "RELEASING.md"),
    join(root, "fixtures", "README.md"),
    join(root, "registries", "README.md"),
    join(root, "registries", "CHANGELOG.md"),
    // The package READMEs are link targets from docs/, so their anchors are part
    // of the graph the docs rely on.
    join(root, "packages", "core", "README.md"),
    join(root, "packages", "react", "README.md"),
    // The package changelogs ship in the tarballs, so a dead link there ships too.
    join(root, "packages", "core", "CHANGELOG.md"),
    join(root, "packages", "react", "CHANGELOG.md"),
    ...mdFiles(join(root, "docs")).sort(),
    ...mdFiles(join(root, "plugins")).sort(),
  ].map((f) => [
    relative(root, f).split(sep).join("/"),
    readFileSync(f, "utf8"),
  ]),
);
const linkProblems = linkFindings(linkedMd, (rel) =>
  existsSync(join(root, ...rel.split("/"))),
);
for (const { label, error } of linkProblems) fail(`links ${label}`, error);
linkProblems.length === 0
  ? ok(
      `links — ${linkedMd.size} documents, every relative target and anchor resolves`,
    )
  : null;

// Must fail on a dead anchor, and must pass the shape that looks broken and is not.
const seededDead = new Map([
  ["a.md", "[x](b.md#nope)"],
  ["b.md", "# Real heading"],
]);
linkFindings(seededDead).some((f) => f.error === "no heading with that anchor")
  ? ok("links probe: a dead anchor is caught")
  : fail(
      "links probe: a dead anchor is caught",
      "seeded dead anchor produced no finding",
    );
linkFindings(new Map([["a.md", "[x](gone.md)"]])).some(
  (f) => f.error === "unknown target",
)
  ? ok("links probe: a missing target is caught")
  : fail(
      "links probe: a missing target is caught",
      "seeded missing file produced no finding",
    );
// The package READMEs link the canonical host, because npm renders them beside a
// package that ships no `docs/`. Those links are checked like any other.
linkFindings(
  new Map([["a.md", "[x](https://coffeejson.org/docs/gone.md)"]]),
).some((f) => f.error === "unknown target")
  ? ok("links probe: a dead canonical-host target is caught")
  : fail(
      "links probe: a dead canonical-host target is caught",
      "seeded missing served file produced no finding",
    );
servedRepoPath("https://coffeejson.org/docs/spec/03-recipe/#gear-object") ===
"docs/spec/03-recipe.md#gear-object"
  ? ok("links probe: a doc page's URL is checked against its markdown")
  : fail(
      "links probe: a doc page's URL is checked against its markdown",
      "page path not mapped back to its source",
    );
servedRepoPath("https://example.com/docs/spec/01-overview.md") === null
  ? ok("links probe: another host's path is not read as this repo's")
  : fail(
      "links probe: another host's path is not read as this repo's",
      "prefix match too loose",
    );
// GitHub does not collapse runs of spaces when it slugs a heading, so
// `### Espresso (dose : yield)` really does anchor at `espresso-dose--yield`.
anchorsOf("### Espresso (dose : yield)").has("espresso-dose--yield")
  ? ok(
      "links probe: a double-hyphen anchor is not 'tidied' into a false failure",
    )
  : fail(
      "links probe: a double-hyphen anchor is not 'tidied' into a false failure",
      "slug rule diverged from GitHub's",
    );

section("agent skills — every path, section and manifest they ship");
const { skillFindings, headingsOf } = await import("./check-skills.mjs");
const repoPath = (f) => relative(root, f).split(sep).join("/");
const allFiles = (dir) =>
  readdirSync(dir).flatMap((entry) => {
    if (entry === ".DS_Store") return [];
    const p = join(dir, entry);
    return statSync(p).isDirectory() ? allFiles(p) : [p];
  });
const skillFiles = new Map(
  [
    ...allFiles(join(root, "plugins")),
    join(root, ".claude-plugin", "marketplace.json"),
  ]
    .filter((f) => existsSync(f))
    .map((f) => [repoPath(f), readFileSync(f, "utf8")]),
);
const citableHeadings = headingsOf(
  [
    ...mdFiles(join(root, "docs")),
    ...[
      "CONTRIBUTING.md",
      "CHANGELOG.md",
      "README.md",
      "recipes/README.md",
      "fixtures/README.md",
    ].map((f) => join(root, f)),
  ].map((f) => readFileSync(f, "utf8")),
);
// The reference implementations, as the status table of the versioning chapter
// names them in its first cell.
const referencePackages = [
  ...(
    readFileSync(join(root, "docs/spec/07-versioning.md"), "utf8")
      .split("\n")
      .find(
        (line) =>
          line.startsWith("|") && line.includes("Reference implementations"),
      )
      ?.split("|")[1] ?? ""
  ).matchAll(/`([^`]+)`/g),
].map((m) => m[1]);
referencePackages.length > 0
  ? ok(
      `skills — the specification names ${referencePackages.length} reference implementations`,
    )
  : fail(
      "skills — the specification names its reference implementations",
      "no row of the status table in docs/spec/07-versioning.md says so: re-point the extractor",
    );
const skillProblems = skillFindings({
  files: skillFiles,
  referencePackages,
  exists: (rel) =>
    rel.includes("*")
      ? globSync(rel, { cwd: root }).length > 0
      : existsSync(join(root, ...rel.split("/"))),
  headings: citableHeadings,
  versionAllow: [
    {
      file: "plugins/coffeejson/skills/coffeejson-integration/references/consuming.md",
      token: "1.0.0",
    },
    {
      file: "plugins/coffeejson/skills/coffeejson-integration/references/consuming.md",
      token: "v1.0",
    },
  ],
  isLink: (rel) => lstatSync(join(root, ...rel.split("/"))).isSymbolicLink(),
});
for (const { label, error } of skillProblems) fail(`skills ${label}`, error);
if (skillProblems.length === 0)
  ok(`skills — ${skillFiles.size} files, everything they name resolves`);

const probeSkill = "plugins/coffeejson/skills/probe-skill";
const probeManifest = `${JSON.stringify(
  {
    $schema: "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json",
    name: "coffeejson",
    version: "1.3.0",
    repository: "https://github.com/coffeejson-org/coffeejson",
  },
  null,
  2,
)}\n`;
const probeFiles = () =>
  new Map([
    [
      `${probeSkill}/SKILL.md`,
      "---\nname: probe-skill\ndescription: A probe.\nlicense: Apache-2.0\n---\n\n# Probe\n\nSee `references/probe.md`.\n",
    ],
    [`${probeSkill}/README.md`, "# probe-skill\n\n## Tuning\n"],
    [`${probeSkill}/references/probe.md`, "# Probe reference\n"],
    ["plugins/coffeejson/README.md", "# Index\n\nprobe-skill\n"],
    ["plugins/coffeejson/plugin.json", probeManifest],
    ["plugins/coffeejson/.claude-plugin/plugin.json", probeManifest],
    [
      ".claude-plugin/marketplace.json",
      JSON.stringify({
        name: "coffeejson",
        description: "A probe.",
        plugins: [{ name: "coffeejson", source: "./plugins/coffeejson" }],
      }),
    ],
  ]);
const { pluginVersionFinding } = await import("./check-plugin-version.mjs");
for (const [label, want, state] of [
  [
    "a push that leaves the plugin alone",
    0,
    { changed: false, before: "1.3.1", after: "1.3.1" },
  ],
  [
    "a push that changes the plugin and keeps its version",
    1,
    { changed: true, before: "1.3.1", after: "1.3.1" },
  ],
  [
    "a push that changes the plugin and lowers its version",
    1,
    { changed: true, before: "1.3.1", after: "1.3.0" },
  ],
  [
    "a push whose changes follow one raise",
    0,
    { changed: true, before: "1.3.1", after: "1.4.0" },
  ],
  ["a raise past nine", 0, { changed: true, before: "1.9.0", after: "1.10.0" }],
  [
    "a plugin new in this push",
    0,
    { changed: true, before: undefined, after: "0.1.0" },
  ],
])
  (pluginVersionFinding(state) === null ? 0 : 1) === want
    ? ok(`plugin version probe: ${label}`)
    : fail(
        `plugin version probe: ${label}`,
        String(pluginVersionFinding(state)),
      );
const probeFindings = (seed = () => {}, options = {}) => {
  const files = probeFiles();
  seed(files);
  return skillFindings({
    files,
    exists: (rel) => files.has(rel),
    headings: citableHeadings,
    versionAllow: [],
    isLink: () => false,
    ...options,
  });
};
const swap = (path, from, to) => (files) =>
  files.set(path, files.get(path).replace(from, to));
const append = (path, text) => (files) =>
  files.set(path, `${files.get(path)}\n${text}\n`);
const skillMd = `${probeSkill}/SKILL.md`;
const unseeded = probeFindings();
unseeded.length === 0
  ? ok("skills probe: the unseeded map is clean")
  : fail(
      "skills probe: the unseeded map is clean",
      unseeded.map((f) => `${f.label}: ${f.error}`).join("\n"),
    );
for (const [rule, label, seed, options] of [
  [
    "frontmatter",
    "a double hyphen in a name",
    (files) => {
      for (const [path, text] of [...files]) {
        files.delete(path);
        files.set(
          path.replace("probe-skill", "probe--skill"),
          text.replaceAll("probe-skill", "probe--skill"),
        );
      }
    },
  ],
  [
    "frontmatter",
    "a colon-space in a description",
    swap(skillMd, "A probe.", "A probe: it probes."),
  ],
  [
    "index",
    "a skill missing from the plugin README",
    swap("plugins/coffeejson/README.md", "probe-skill", "nothing"),
  ],
  [
    "link",
    "a link out of the skill's folder",
    append(skillMd, "[index](../../README.md)"),
  ],
  ["path", "a path that is gone", append(skillMd, "`docs/spec/99-gone.md`")],
  [
    "section",
    "a heading that was renamed",
    append(skillMd, "section Evolving 1.0 in place"),
  ],
  [
    "version",
    "a stated format minor",
    append(skillMd, "There is no vocabulary in v1.1 for it."),
  ],
  [
    "manifest",
    "an extra top-level key",
    swap("plugins/coffeejson/plugin.json", '"name"', '"skills": [],\n  "name"'),
  ],
  [
    "copy",
    "a copy that differs by one byte",
    swap("plugins/coffeejson/.claude-plugin/plugin.json", "1.3.0", "1.3.1"),
  ],
  ["copy", "a copy that is a link", undefined, { isLink: () => true }],
  [
    "marketplace",
    "a source at the repository root",
    swap(".claude-plugin/marketplace.json", "./plugins/coffeejson", "./"),
  ],
  [
    "token",
    "a home path",
    append(skillMd, ["", "Users", "someone", "notes"].join("/")),
  ],
  ["reference", "a reference by bare name", append(skillMd, "`probe.md`")],
  ["empty", "a plugin with no SKILL.md", (files) => files.delete(skillMd)],
  [
    "empty",
    "a plugin with no plugin.json",
    (files) => files.delete("plugins/coffeejson/plugin.json"),
  ],
  [
    "packages",
    "a reference implementation the SDK page has no section for",
    (files) =>
      files.set(
        "plugins/coffeejson/skills/coffeejson-integration/references/sdk-surfaces.md",
        "# The reference SDKs\n\n## `@coffeejson/core`\n",
      ),
    { referencePackages: ["@coffeejson/core", "coffeejson-python"] },
  ],
])
  probeFindings(seed, options).some(
    (f) => f.error && f.label.startsWith(`${rule} `),
  )
    ? ok(`skills probe: ${label} is caught`)
    : fail(
        `skills probe: ${label} is caught`,
        `seeded drift produced no ${rule} finding`,
      );

section(
  "registries — data consistency, prose seeds, and the repo's own documents",
);
const { registryFindings } = await import("./check-registries.mjs");
const gearRegistry = JSON.parse(
  readFileSync(join(root, "registries", "gear.json"), "utf8"),
);
const varietalRegistry = JSON.parse(
  readFileSync(join(root, "registries", "varietals.json"), "utf8"),
);
// The registries that are a prose list as data — checked token for token against
// the chapter that recommends them.
const TOKEN_REGISTRIES = [
  {
    file: "addition-types.json",
    key: "addition_types",
    section: "Addition type",
  },
  {
    file: "producer-roles.json",
    key: "producer_roles",
    section: "Producer role",
  },
].map((r) => ({
  ...r,
  data: JSON.parse(readFileSync(join(root, "registries", r.file), "utf8")),
}));
// One fixture carries deliberately off-registry tokens (that is its whole subject), so it is
// not a document this sweep can hold to the registries. Excluded by name rather than by luck:
// only gear ids are checked against documents today, and the obvious next step is not.
const offRegistryByDesign = new Set([
  "forward-compat-unknown-registry-values.json",
]);
const registryDocs = [
  ...jsonFiles(join(root, "fixtures", "valid")).filter(
    (f) => !offRegistryByDesign.has(basename(f)),
  ),
  ...recipeFiles,
].map((f) => ({
  label: relative(root, f),
  doc: JSON.parse(readFileSync(f, "utf8")),
}));
for (const { label, error } of registryFindings(
  gearRegistry,
  varietalRegistry,
  proseDocs.vocabularies,
  registryDocs,
  TOKEN_REGISTRIES,
))
  error ? fail(`registry ${label}`, error) : ok(`registry ${label}`);

const GEAR_CHANGELOG = join("registries", "CHANGELOG.md");
const gearChangelogLabel = `registry ${GEAR_CHANGELOG} has a section for gear.json's version ${gearRegistry.version}`;
readFileSync(join(root, GEAR_CHANGELOG), "utf8")
  .split("\n")
  .includes(`## ${gearRegistry.version}`)
  ? ok(gearChangelogLabel)
  : fail(
      gearChangelogLabel,
      `registries/gear.json says version ${gearRegistry.version}, and ${GEAR_CHANGELOG} has no "## ${gearRegistry.version}" heading; add one that says what changed`,
    );

// Otherwise well-formed — roles and category present — so the finding can only be
// the reserved-id guard. Without them the entry trips two unrelated checks and the
// probe passes even if the guard is deleted.
const customEntry = {
  gear: [
    ...gearRegistry.gear,
    { id: "custom", roles: ["brewer"], category: "dripper", label: "x" },
  ],
};
registryFindings(
  customEntry,
  varietalRegistry,
  proseDocs.vocabularies,
  [],
).some((f) => f.label === "gear custom" && f.error?.includes("escape hatch"))
  ? ok("registry probe: a custom registry entry is rejected")
  : fail(
      "registry probe: a custom registry entry is rejected",
      "seeded entry produced no finding",
    );
// Injected into the seed table itself — the file's earlier bare `hario-v60`
// mentions are outside the section the extractor reads.
const ghostProse = proseDocs.vocabularies.replace(
  "`hario-v60` · `chemex`",
  "`hario-v60` · `ghost-brewer` · `chemex`",
);
registryFindings(gearRegistry, varietalRegistry, ghostProse, []).some(
  (f) => f.label === "prose gear seeds" && f.error?.includes("ghost-brewer"),
)
  ? ok("registry probe: a prose slug missing from the data is caught")
  : fail(
      "registry probe: a prose slug missing from the data is caught",
      "seeded slug produced no finding",
    );
const probeDoc = (id) => ({
  coffeejson: "1.0",
  recipes: [
    {
      title: "x",
      coffee: { value: 1, unit: "gram" },
      water: { value: 1, unit: "gram" },
      brewer: { id },
    },
  ],
});
registryFindings(gearRegistry, varietalRegistry, proseDocs.vocabularies, [
  { label: "probe", doc: probeDoc("not-registered") },
]).some(
  (f) =>
    f.label === "document gear probe" && f.error?.includes("not-registered"),
)
  ? ok("registry probe: an unregistered document gear id is caught")
  : fail(
      "registry probe: an unregistered document gear id is caught",
      "seeded id produced no finding",
    );
// A grinder in a brewer slot: JSON Schema cannot see it, and only the registry knows.
registryFindings(gearRegistry, varietalRegistry, proseDocs.vocabularies, [
  { label: "probe", doc: probeDoc("comandante-c40") },
]).some(
  (f) =>
    f.label === "document gear roles probe" &&
    f.error?.includes("comandante-c40 in brewer"),
)
  ? ok("registry probe: gear used in a slot it does not play is caught")
  : fail(
      "registry probe: gear used in a slot it does not play is caught",
      "seeded misplacement produced no finding",
    );
for (const id of ["acaia-pearl", "fellow-stagg-ekg"])
  for (const slot of ["brewer", "basket", "grinder"]) {
    const doc = probeDoc("hario-v60");
    if (slot === "grinder") doc.recipes[0].grind = { grinder: { id } };
    else doc.recipes[0][slot] = { id };
    registryFindings(gearRegistry, varietalRegistry, proseDocs.vocabularies, [
      { label: "probe", doc },
    ]).some(
      (f) =>
        f.label === "document gear roles probe" &&
        f.error?.includes(`${id} in ${slot}`),
    )
      ? ok(`registry probe: ${id} in a ${slot} slot is caught`)
      : fail(
          `registry probe: ${id} in a ${slot} slot is caught`,
          "seeded misplacement produced no finding",
        );
  }
for (const role of ["scale", "kettle"])
  registryFindings(
    gearRegistry,
    varietalRegistry,
    proseDocs.vocabularies.replaceAll(`\`${role}\``, role),
    [],
  ).some((f) => f.label === "prose gear roles" && f.error?.includes(role))
    ? ok(`registry probe: a prose paragraph that drops ${role} is caught`)
    : fail(
        `registry probe: a prose paragraph that drops ${role} is caught`,
        "seeded drift produced no finding",
      );
// A non-array `roles` must report, not throw and abort the sweep.
registryFindings(
  { gear: [{ id: "x", label: "X", roles: 5 }] },
  varietalRegistry,
  proseDocs.vocabularies,
  [],
).some((f) => f.label === "gear x" && f.error?.includes("roles is required"))
  ? ok("registry probe: a malformed roles reports rather than throwing")
  : fail(
      "registry probe: a malformed roles reports rather than throwing",
      "seeded value produced no finding",
    );
// An alias is a synonym this repository's own documents never write.
registryFindings(gearRegistry, varietalRegistry, proseDocs.vocabularies, [
  { label: "probe", doc: probeDoc("sage-bambino") },
]).some(
  (f) => f.label === "document gear probe" && f.error?.includes("sage-bambino"),
)
  ? ok("registry probe: an alias id in one of the repo's documents is caught")
  : fail(
      "registry probe: an alias id in one of the repo's documents is caught",
      "seeded alias produced no finding",
    );
const refutedAlias = {
  varietals: [{ name: "Batian", aliases: ["BM139"] }],
};
registryFindings(gearRegistry, refutedAlias, proseDocs.vocabularies, []).some(
  (f) =>
    f.label === "varietal refuted aliases" &&
    f.error?.includes("BM139 as Batian"),
)
  ? ok("registry probe: BM139 listed as Batian is caught")
  : fail(
      "registry probe: BM139 listed as Batian is caught",
      "seeded alias produced no finding",
    );
// The lookup a producer runs, run over this repository's own documents. It is
// where `brand` and `model` beside a registered id are caught, since the
// authoring schema lists no gear.
const { DECODE_ERROR_KINDS, decodeScanned, gearRegistryIssues } =
  await builtCore();
const lookupFailures = registryDocs.flatMap(({ label, doc }) =>
  gearRegistryIssues(doc, gearRegistry).map(
    (issue) => `${label} ${issue.path}: ${issue.message}`,
  ),
);
lookupFailures.length
  ? fail("gear lookup over the repo's documents", lookupFailures.join("; "))
  : ok("gear lookup over the repo's documents");
const describedEntry = {
  id: "probe-dripper",
  label: "Probe Dripper",
  roles: ["brewer"],
  category: "dripper",
  former_labels: ["Probe Dripper Classic", "Probe Cone"],
  names: {
    ja: {
      name: "プローブドリッパー",
      source: "https://example.com/ja/dripper",
    },
  },
};
const described = (entry, version = gearRegistry.version) => ({
  ...(version === null ? {} : { version }),
  gear: [...gearRegistry.gear, entry],
});
registryFindings(
  described(describedEntry),
  varietalRegistry,
  proseDocs.vocabularies,
  [],
)
  .filter((f) => f.label === "gear probe-dripper" || f.label === "gear version")
  .every((f) => f.error === null)
  ? ok("registry probe: version, former_labels and names in their shape pass")
  : fail(
      "registry probe: version, former_labels and names in their shape pass",
      "a well-formed entry drew a finding",
    );
for (const [what, entry, version] of [
  ["a version that is not a date", describedEntry, "2026-02-30"],
  ["a missing version", describedEntry, null],
  ["an empty former_labels", { ...describedEntry, former_labels: [] }],
  [
    "former_labels repeating the current label",
    { ...describedEntry, former_labels: ["Probe Dripper"] },
  ],
  ["an empty names", { ...describedEntry, names: {} }],
  [
    "a names key that is no language tag",
    { ...describedEntry, names: { "japanese!": describedEntry.names.ja } },
  ],
  [
    "a name without its source",
    { ...describedEntry, names: { ja: { name: "プローブ" } } },
  ],
  [
    "a name whose source is no https page",
    { ...describedEntry, names: { ja: { name: "プローブ", source: "maker" } } },
  ],
])
  registryFindings(
    described(entry, version),
    varietalRegistry,
    proseDocs.vocabularies,
    [],
  ).some(
    (f) =>
      (f.label === "gear probe-dripper" || f.label === "gear version") &&
      f.error !== null,
  )
    ? ok(`registry probe: ${what} is caught`)
    : fail(
        `registry probe: ${what} is caught`,
        "seeded value produced no finding",
      );
const driftedTokens = TOKEN_REGISTRIES.map((r, i) =>
  i === 0
    ? { ...r, data: { ...r.data, [r.key]: [...r.data[r.key], "ghost-token"] } }
    : r,
);
registryFindings(
  gearRegistry,
  varietalRegistry,
  proseDocs.vocabularies,
  [],
  driftedTokens,
).some(
  (f) =>
    f.label === "registry parity addition-types.json" &&
    f.error?.includes("ghost-token"),
)
  ? ok("registry probe: a token the prose does not recommend is caught")
  : fail(
      "registry probe: a token the prose does not recommend is caught",
      "seeded token produced no finding",
    );

section(
  "recipe chapter examples — each passes the authoring schema and the gear lookup",
);
// Most of these are part of a document, so each is put where it belongs in a
// recipe that is otherwise complete, and an elided list gets one step. The first
// member here that an example has names its place.
const PLACES = [
  ["coffeejson", (whole) => whole],
  ["title", (recipe) => recipe],
  ["kind", (step) => ({ steps: [step] })],
  ["type", (addition) => ({ additions: [addition] })],
  ["material", (filter) => ({ filter })],
  ["setting", (grind) => ({ grind })],
  ["unit", (water) => ({ water })],
  ["id", (brewer) => ({ brewer })],
  ["url", (author) => ({ author })],
  ["additions", (members) => members],
  ["finish_window_s", (members) => members],
];
const exampleValues = (block) => {
  const text = block.replace(/\/\* … \*\//g, '{ "kind": "wait" }');
  for (const read of [
    () => [JSON.parse(text)],
    () =>
      text
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line)),
    () => [JSON.parse(`{${text}}`)],
  ])
    try {
      return read();
    } catch {
      // The next form.
    }
  return [undefined];
};
const recipeChapter = readFileSync(
  join(root, "docs", "spec", "03-recipe.md"),
  "utf8",
);
for (const [i, [, block]] of [
  ...recipeChapter.matchAll(/```json\n([\s\S]*?)```/g),
].entries())
  for (const value of exampleValues(block)) {
    const label = `docs/spec/03-recipe.md block ${i + 1}: ${JSON.stringify(value)?.slice(0, 60)}`;
    const place = value && PLACES.find(([member]) => member in value);
    if (!place) {
      fail(label, "no place in a recipe is known for this example");
      continue;
    }
    const part = place[1](value);
    const stated = "water" in part || "ratio" in part ? {} : { ratio: 16 };
    const doc =
      part === value && "coffeejson" in value
        ? value
        : {
            coffeejson: currentFormat,
            recipes: [
              {
                title: "Example",
                coffee: { value: 15, unit: "gram" },
                ...stated,
                ...part,
              },
            ],
          };
    const problems = [
      ...(validateAuthoring(doc) ? [] : validateAuthoring.errors),
      ...gearRegistryIssues(doc, gearRegistry),
    ];
    problems.length === 0
      ? ok(label)
      : fail(
          label,
          problems
            .map((p) => `${p.instancePath ?? p.path} ${p.message}`)
            .join("\n"),
        );
  }

section("schema — every bare number is on the roster");
for (const { label, error } of bareNumberFindings(
  JSON.parse(readFileSync(SCHEMA_PATH, "utf8")),
))
  error ? fail(label, error) : ok(label);

section(
  "fixtures/README.md — the tables and the directories describe each other",
);
const { catalogFindings } = await import("./check-fixture-catalog.mjs");
const fixtureNames = (dir) =>
  jsonFiles(join(root, "fixtures", dir)).map((f) => basename(f));
const fixturesReadme = readFileSync(
  join(root, "fixtures", "README.md"),
  "utf8",
);
const fixtureDirs = {
  valid: fixtureNames("valid"),
  invalid: fixtureNames("invalid"),
};
for (const { label, error } of catalogFindings(fixturesReadme, fixtureDirs))
  error ? fail(`catalog ${label}`, error) : ok(`catalog ${label}`);

catalogFindings(fixturesReadme, {
  ...fixtureDirs,
  invalid: [...fixtureDirs.invalid, "ghost-fixture.json"],
}).some(
  (f) =>
    f.label === "invalid/ table" && f.error?.includes("ghost-fixture.json"),
)
  ? ok("catalog probe: a fixture with no table row is caught")
  : fail(
      "catalog probe: a fixture with no table row is caught",
      "seeded file produced no finding",
    );
catalogFindings(
  fixturesReadme.replace("| `minimal.json` |", "| `renamed-away.json` |"),
  fixtureDirs,
).some((f) => f.label === "valid/ table" && f.error?.includes("minimal.json"))
  ? ok("catalog probe: a table row naming no file is caught")
  : fail(
      "catalog probe: a table row naming no file is caught",
      "seeded row produced no finding",
    );

const { consistencyFindings } = await import("./check-consistency.mjs");
section(
  "documents — no document contradicts itself where the schema cannot look",
);
const consistencyDocs = [
  ...jsonFiles(join(root, "fixtures", "valid")),
  ...recipeFiles,
];
for (const f of consistencyDocs)
  for (const { label, error, level } of consistencyFindings(
    relative(root, f),
    JSON.parse(readFileSync(f, "utf8")),
  ))
    error
      ? level === "warning"
        ? warn(label, error)
        : fail(label, error)
      : ok(label);

consistencyFindings("probe", {
  recipes: [
    {
      coffee: { value: 15, unit: "gram" },
      water: { value: 250, unit: "gram" },
      ratio: 99,
    },
  ],
}).some((f) => f.error?.includes("authoritative"))
  ? ok("consistency probe: a ratio the measurements refute is caught")
  : fail(
      "consistency probe: a ratio the measurements refute is caught",
      "seeded document produced no finding",
    );
consistencyFindings("probe", {
  recipes: [{ coffee: { min: 30, max: 15, unit: "gram" } }],
}).some((f) => f.error?.includes("empty window"))
  ? ok("consistency probe: an inverted min/max window is caught")
  : fail(
      "consistency probe: an inverted min/max window is caught",
      "seeded document produced no finding",
    );
// `rest_days` is a window with no unit, so a unit-gated sweep would skip it.
consistencyFindings("probe", {
  beans: [{ name: "x", rest_days: { min: 30, max: 14 } }],
}).some((f) => f.error?.includes("empty window"))
  ? ok("consistency probe: an inverted window carrying no unit is caught")
  : fail(
      "consistency probe: an inverted window carrying no unit is caught",
      "seeded document produced no finding",
    );
// Recipe § Ratio: one ratio holds across a coupled window, so both ends are checkable.
consistencyFindings("probe", {
  recipes: [
    {
      coffee: { min: 25, max: 45, unit: "gram" },
      water: { min: 657, max: 675, unit: "gram" },
      ratio: 15,
    },
  ],
}).some((f) => f.error?.includes("window's min"))
  ? ok(
      "consistency probe: a coupled window whose low end misses the ratio is caught",
    )
  : fail(
      "consistency probe: a coupled window whose low end misses the ratio is caught",
      "seeded document produced no finding",
    );
// Recipe § Water quantity: water by volume counts 1 mL as 1 g, so its ratio is checked.
consistencyFindings("probe", {
  recipes: [
    {
      coffee: { value: 15, unit: "gram" },
      water: { value: 225, unit: "milliliter" },
      ratio: 17,
    },
  ],
}).some((f) => f.error?.includes("authoritative"))
  ? ok("consistency probe: a ratio beside water by volume is compared")
  : fail(
      "consistency probe: a ratio beside water by volume is compared",
      "seeded document produced no finding",
    );
// Ounce is a mass, so it compares against grams.
consistencyFindings("probe", {
  recipes: [
    {
      coffee: { value: 1, unit: "ounce" },
      water: { value: 250, unit: "gram" },
      ratio: 99,
    },
  ],
}).some((f) => f.error?.includes("authoritative"))
  ? ok("consistency probe: a cross-unit mass ratio is still compared")
  : fail(
      "consistency probe: a cross-unit mass ratio is still compared",
      "seeded document produced no finding",
    );
const pours = (unit, water, ...to) => ({
  recipes: [
    {
      coffee: { value: 15, unit: "gram" },
      water: { value: water, unit },
      steps: to.map((value) => ({ to_water: { value, unit } })),
    },
  ],
});
for (const [what, doc, expect] of [
  ["a pour above the recipe's water", pours("gram", 250, 50, 260), "above"],
  ["a schedule that stops short", pours("gram", 250, 50, 150), "short of"],
  [
    "a short milliliter schedule",
    pours("milliliter", 225, 50, 150),
    "short of",
  ],
  ["a schedule that reaches the water", pours("gram", 250, 50, 250), null],
  [
    "a milliliter schedule that reaches it",
    pours("milliliter", 225, 225),
    null,
  ],
  // One of the warnings `documentWarnings` gives, to show that they reach this
  // sweep. Where each is drawn is in fixtures/warning/, checked below.
  [
    "a per-pour amount written as the target",
    pours("milliliter", 60, 50, 40, 60),
    "lower than an earlier",
  ],
  [
    "a falling target on a recipe that states a ratio and no water",
    {
      recipes: [
        {
          coffee: { value: 15, unit: "gram" },
          ratio: 16,
          steps: [
            { to_water: { value: 5, unit: "ounce" } },
            { to_water: { value: 100, unit: "gram" } },
          ],
        },
      ],
    },
    "lower than an earlier",
  ],
  [
    "a ratio beside water by volume that the measurements bear out",
    {
      recipes: [
        {
          coffee: { value: 15, unit: "gram" },
          water: { value: 225, unit: "milliliter" },
          ratio: 15,
        },
      ],
    },
    null,
  ],
  [
    "a schedule in grams that reaches water in milliliters",
    {
      recipes: [
        {
          coffee: { value: 15, unit: "gram" },
          water: { value: 225, unit: "milliliter" },
          steps: [
            { to_water: { value: 45, unit: "gram" } },
            { to_water: { value: 225, unit: "gram" } },
          ],
        },
      ],
    },
    null,
  ],
  [
    "a pour in grams above water in milliliters",
    {
      recipes: [
        {
          coffee: { value: 15, unit: "gram" },
          water: { value: 225, unit: "milliliter" },
          steps: [{ to_water: { value: 240, unit: "gram" } }],
        },
      ],
    },
    "above",
  ],
]) {
  const warned = consistencyFindings("probe", doc).filter(
    (f) => f.level === "warning",
  );
  (
    expect === null
      ? warned.length === 0
      : warned.length === 1 && warned[0].error.includes(expect)
  )
    ? ok(
        `consistency probe: ${what} is ${expect === null ? "quiet" : "a warning"}`,
      )
    : fail(
        `consistency probe: ${what} is ${expect === null ? "quiet" : "a warning"}`,
        JSON.stringify(warned),
      );
}

section(
  "transport scan vectors — the § Accepting-links-from-any-host contract, executed",
);
// transport.md § Encoding, kept literal: parse URL → require http(s) → read d →
// remove ASCII whitespace → enforce the two Base64 alphabets (Node's decoder
// silently skips illegal characters) → re-pad, decode → dispatch on the first
// byte → cap at 8192 bytes, bounding the inflate → strict UTF-8 → JSON.parse →
// envelope.
const decodeShareUrl = (input) => {
  let url;
  try {
    url = new URL(input);
  } catch {
    return { rejected: "not a URL" };
  }
  if (url.protocol !== "https:" && url.protocol !== "http:")
    return { rejected: "not an http(s) URL" };
  const d = url.searchParams.get("d");
  if (d === null) return { rejected: "no d parameter" };
  if (d === "") return { rejected: "empty d parameter" };
  const compact = d.replace(/[\t\n\f\r ]/g, "");
  if (!/^[A-Za-z0-9+/_-]*=*$/.test(compact))
    return { rejected: "characters outside the Base64 alphabets" };
  const b64 = compact
    .replace(/=+$/, "")
    .replaceAll("-", "+")
    .replaceAll("_", "/");
  const bytes = Buffer.from(
    b64 + "=".repeat((4 - (b64.length % 4)) % 4),
    "base64",
  );
  // The encoding discriminator (transport.md § Compression): one byte, decided
  // once, never retried. A JSON document begins '{' (0x7B); a zlib stream carries
  // CM 8 in the low nibble and passes the modulo-31 header check, where testing
  // 0x78 exactly would reject a legal small-window producer.
  const zlibHeader =
    bytes.length > 1 &&
    (bytes[0] & 0x0f) === 8 &&
    ((bytes[0] << 8) | bytes[1]) % 31 === 0 &&
    !(bytes[1] & 0x20);
  let payload;
  if (bytes.length > 0 && bytes[0] === 0x7b) {
    if (bytes.length > 8192)
      return { rejected: "decoded payload exceeds the 8192-byte cap" };
    payload = bytes;
  } else if (zlibHeader) {
    // Base64 length does not bound a compressed document. A kilobyte can inflate
    // to megabytes, so stop at the cap and reject.
    try {
      payload = inflateSync(bytes, { maxOutputLength: 8192 });
    } catch (e) {
      return {
        rejected:
          e.code === "ERR_BUFFER_TOO_LARGE"
            ? "payload inflates past the 8192-byte cap"
            : "compressed payload is damaged — not a well-formed zlib stream",
      };
    }
  } else {
    return {
      rejected:
        "decoded payload begins neither '{' nor a zlib header — unrecognized encoding",
    };
  }
  let text;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(payload);
  } catch {
    return { rejected: "payload bytes are not valid UTF-8" };
  }
  let doc;
  try {
    doc = JSON.parse(text);
  } catch {
    return { rejected: "payload decodes but is not JSON" };
  }
  if (
    typeof doc !== "object" ||
    doc === null ||
    Array.isArray(doc) ||
    typeof doc.coffeejson !== "string"
  )
    return { rejected: "JSON object without a coffeejson member" };
  // docs/spec/07-versioning.md § The version gate: the major component alone, and
  // before the envelope check — a major nobody reads is not a major whose
  // collections are ours to judge. The grammar is MAJOR.MINOR, no patch component
  // and no leading zero on the major, so a spelling outside it names no major.
  const major = /^(0|[1-9][0-9]*)\.[0-9]+$/.exec(doc.coffeejson)?.[1];
  if (major === undefined || Number(major) !== 1)
    return {
      rejected: "a coffeejson major version this consumer does not support",
    };
  // docs/spec/02-envelope.md: absent and empty state the same thing, a non-array
  // reads as absent, and an element that is not an object does not count.
  const carries = (key) =>
    Array.isArray(doc[key]) &&
    doc[key].some(
      (e) => typeof e === "object" && e !== null && !Array.isArray(e),
    );
  if (!carries("beans") && !carries("recipes"))
    return {
      rejected: "neither a non-empty beans nor a non-empty recipes collection",
    };
  return { document: doc };
};

// `@coffeejson/core` ships this algorithm as `decodeScanned`; the reader above is
// an INDEPENDENT implementation of the same prose, deliberately kept so the
// vectors prove the spec is implementable rather than that the package agrees with
// itself. A disagreement means prose and shipped code have diverged.
const packageOutcome = (input) => {
  const r = decodeScanned(input);
  return r.ok ? { document: r.document } : { rejectedKind: r.error.kind };
};

const { vectors } = JSON.parse(
  readFileSync(
    join(root, "fixtures", "transport", "scan-vectors.json"),
    "utf8",
  ),
);
for (const vector of vectors) {
  const outcome = decodeShareUrl(vector.input);
  const pkg = packageOutcome(vector.input);
  if (vector.expect === "document") {
    JSON.stringify(pkg.document) === JSON.stringify(vector.document)
      ? ok(`scan ${vector.name} — @coffeejson/core agrees`)
      : fail(
          `scan ${vector.name} — @coffeejson/core agrees`,
          pkg.document
            ? "decoded a different document"
            : `rejected as "${pkg.rejectedKind}"`,
        );
  } else {
    // The vector's own `kind` is the contract. A vector naming a kind the
    // package does not vend would otherwise pass by agreeing with nothing.
    DECODE_ERROR_KINDS.includes(vector.kind)
      ? ok(`scan ${vector.name} names a vended error kind`)
      : fail(
          `scan ${vector.name} names a vended error kind`,
          vector.kind === undefined
            ? "the vector states no kind"
            : `no such kind: "${vector.kind}"`,
        );
    pkg.rejectedKind === vector.kind
      ? ok(`scan ${vector.name} — @coffeejson/core rejects for the same reason`)
      : fail(
          `scan ${vector.name} — @coffeejson/core rejects for the same reason`,
          `package said "${pkg.rejectedKind}", the vector states "${vector.kind}"`,
        );
  }
  if (vector.expect === "document") {
    if (!outcome.document) {
      fail(
        `scan ${vector.name}`,
        `rejected (${outcome.rejected}), but this vector must decode`,
      );
      continue;
    }
    JSON.stringify(outcome.document) === JSON.stringify(vector.document)
      ? ok(`scan ${vector.name}`)
      : fail(
          `scan ${vector.name}`,
          "decoded, but the document differs from the vector's expectation",
        );
    validate(outcome.document)
      ? ok(`scan ${vector.name} document validates`)
      : fail(`scan ${vector.name} document validates`, errorText());
  } else if (!outcome.rejected) {
    fail(`scan ${vector.name}`, "decoded, but this vector must be rejected");
  } else {
    // A vector rejecting for the wrong reason is an implementation passing by
    // accident.
    outcome.rejected === vector.reason
      ? ok(`scan ${vector.name} rejected — ${outcome.rejected}`)
      : fail(
          `scan ${vector.name}`,
          `rejected as "${outcome.rejected}", but the vector states "${vector.reason}"`,
        );
  }
}

section(
  "transport file binding — a byte-order mark is the consumer's to discard",
);
// transport.md § File: a producer must not write one, and a consumer that meets
// one reads past it rather than rejecting the document. The fixture carries the
// real bytes, so the mark itself is asserted first — a fixture that quietly lost
// it would keep passing the parse below while testing nothing.
const bomBytes = readFileSync(
  join(root, "fixtures", "transport", "bom-prefixed-file.json"),
);
const mark = [0xef, 0xbb, 0xbf];
mark.every((b, i) => bomBytes[i] === b)
  ? ok("bom-prefixed-file.json still begins with a byte-order mark")
  : fail(
      "bom-prefixed-file.json still begins with a byte-order mark",
      `first bytes are ${[...bomBytes.subarray(0, 3)].map((b) => b.toString(16)).join(" ")}`,
    );

let bomDoc;
try {
  bomDoc = JSON.parse(bomBytes.toString("utf8").replace(/^\uFEFF/, ""));
} catch (err) {
  bomDoc = null;
  fail("the mark discarded, the file parses", err.message);
}
if (bomDoc) {
  ok("the mark discarded, the file parses");
  validate(bomDoc)
    ? ok("the mark discarded, the document validates")
    : fail("the mark discarded, the document validates", errorText());
}

section(
  "round-trip vectors — what a consumer reads and writes back keeps what it states",
);
// A consumer's writer is its own, so the vector states only what the written
// document must hold, at a JSON Pointer. The reference writer here passes the
// document through; core has no writer from its normalized model to a document,
// and `encodePayload` refuses one.
const pointerAt = (doc, pointer) =>
  pointer
    .split("/")
    .slice(1)
    .map((t) => t.replace(/~1/g, "/").replace(/~0/g, "~"))
    .reduce((node, token) => (node == null ? undefined : node[token]), doc);
const lostFrom = (written, preserve) =>
  preserve
    .filter(
      ({ pointer, value }) =>
        !isDeepStrictEqual(pointerAt(written, pointer), value),
    )
    .map(
      ({ pointer, value }) =>
        `${pointer} holds ${JSON.stringify(pointerAt(written, pointer))}, not ${JSON.stringify(value)}`,
    );
const {
  checkEnvelope,
  documentWarnings,
  normalize,
  encodePayload,
  scopeToRecipe,
} = await builtCore();
const roundTrip = JSON.parse(
  readFileSync(
    join(root, "fixtures", "round-trip", "round-trip-vectors.json"),
    "utf8",
  ),
);
const referenceWriters = {
  "a share link built and scanned back": (doc) => {
    const r = decodeScanned(`https://coffeejson.org/r?d=${encodePayload(doc)}`);
    return r.ok ? r.document : null;
  },
  "each recipe scoped to a document of its own": (doc) => scopeToRecipe(doc, 0),
};
// The probe a vector must fail: a writer that turns the stated milliliters into
// their nominal grams, the way a consumer storing only a mass writes back.
const gramsWriter = (doc) =>
  JSON.parse(JSON.stringify(doc), (_key, v) =>
    v && typeof v === "object" && v.unit === "milliliter"
      ? { ...v, unit: "gram" }
      : v,
  );
for (const vector of roundTrip.vectors) {
  const label = `round-trip ${vector.name}`;
  validate(vector.document)
    ? ok(`${label}: the document validates`)
    : fail(`${label}: the document validates`, errorText());
  const unread = lostFrom(vector.document, vector.preserve);
  unread.length === 0
    ? ok(`${label}: the document states what the vector preserves`)
    : fail(
        `${label}: the document states what the vector preserves`,
        unread.join("\n"),
      );
  for (const [name, write] of Object.entries(referenceWriters)) {
    const written = write(vector.document);
    const lost = written
      ? lostFrom(written, vector.preserve)
      : ["the writer gave no document"];
    lost.length === 0
      ? ok(`${label}: ${name}`)
      : fail(`${label}: ${name}`, lost.join("\n"));
  }
  const recipe = normalize(vector.document).recipes[0];
  const water = vector.preserve.find((p) => p.pointer === "/recipes/0/water");
  !water || isDeepStrictEqual(recipe?.water, water.value)
    ? ok(`${label}: normalize keeps the stated water`)
    : fail(
        `${label}: normalize keeps the stated water`,
        JSON.stringify(recipe?.water),
      );
  if (!vector.preserve.some(({ value }) => value?.unit === "milliliter"))
    continue;
  lostFrom(gramsWriter(vector.document), vector.preserve).length > 0
    ? ok(`${label}: a writer that emits grams fails it`)
    : fail(
        `${label}: a writer that emits grams fails it`,
        "the grams writer kept every preserved value",
      );
}

section(
  "repair vectors — a document that breaks a producer rule reads as the vector says",
);
// A vector asks nothing of a reader's model: `document` and `reads_as` go
// through one reader, and the two results are compared.
const repair = JSON.parse(
  readFileSync(join(root, "fixtures", "repair", "repair-vectors.json"), "utf8"),
);
for (const vector of repair.vectors) {
  const label = `repair ${vector.name}`;
  // Checked both ways, as `reads_as_conformant` is below.
  const accepted = vector.document_conformant === true;
  const expected = `${label}: the authoring schema ${accepted ? "accepts" : "refuses"} the document`;
  validateAuthoring(vector.document) === accepted
    ? ok(expected)
    : fail(
        expected,
        accepted
          ? JSON.stringify(validateAuthoring.errors?.slice(0, 2))
          : "it accepts it",
      );
  if ("refuse" in vector) {
    const refused = checkEnvelope(vector.document);
    !refused.ok && refused.error.kind === vector.refuse
      ? ok(`${label}: refused as ${vector.refuse}`)
      : fail(`${label}: refused as ${vector.refuse}`, JSON.stringify(refused));
    continue;
  }
  if ("extraction_yields" in vector) {
    const derived = normalize(vector.document).tastings.map(
      (t) => t.extractionYield,
    );
    isDeepStrictEqual(derived, vector.extraction_yields)
      ? ok(`${label}: the extraction yields are as stated`)
      : fail(
          `${label}: the extraction yields are as stated`,
          JSON.stringify(derived),
        );
    continue;
  }
  if (!("reads_as" in vector)) {
    fail(label, "the vector states no result");
    continue;
  }
  // Checked both ways, so a vector cannot keep the mark after its `reads_as`
  // became a document the schema accepts.
  const conformant = vector.reads_as_conformant !== false;
  const stated = `${label}: reads_as is ${conformant ? "conformant" : "nonconformant, as the vector says"}`;
  validate(vector.reads_as) === conformant
    ? ok(stated)
    : fail(stated, conformant ? errorText() : "the schema accepts it");
  isDeepStrictEqual(normalize(vector.document), normalize(vector.reads_as))
    ? ok(`${label}: normalize reads both alike`)
    : fail(
        `${label}: normalize reads both alike`,
        JSON.stringify(normalize(vector.document)),
      );
}

section(
  "warning vectors — a validator warns at each place a vector names, and at no other",
);
// Compared as a set of JSON Pointers: the order and the words of a warning are
// each validator's own. Not as two sorted lists, which fail a validator that
// warns of two things at one place.
const samePlaces = (warned, stated) =>
  isDeepStrictEqual(new Set(warned), new Set(stated));
for (const [what, warned, same] of [
  ["a place warned of twice is that place once", ["/a", "/a"], true],
  ["a place too many is caught", ["/a", "/b"], false],
  ["a place too few is caught", [], false],
])
  samePlaces(warned, ["/a"]) === same
    ? ok(`warning probe: ${what}`)
    : fail(
        `warning probe: ${what}`,
        `${JSON.stringify(warned)} compared with ["/a"]`,
      );
const warningVectors = JSON.parse(
  readFileSync(
    join(root, "fixtures", "warning", "warning-vectors.json"),
    "utf8",
  ),
);
for (const vector of warningVectors.vectors) {
  const label = `warning ${vector.name}`;
  validate(vector.document)
    ? ok(`${label}: the document validates`)
    : fail(`${label}: the document validates`, errorText());
  // The command line's `--strict` must answer "valid" for it as well.
  validateAuthoring(vector.document)
    ? ok(`${label}: the document passes the authoring schema`)
    : fail(
        `${label}: the document passes the authoring schema`,
        JSON.stringify(validateAuthoring.errors?.slice(0, 2)),
      );
  const warned = documentWarnings(vector.document).map((w) => w.path);
  samePlaces(warned, vector.warnings)
    ? ok(`${label}: warned of at ${vector.warnings.join(", ") || "no place"}`)
    : fail(
        `${label}: warned of at ${vector.warnings.join(", ") || "no place"}`,
        `warned of at ${warned.join(", ") || "no place"}`,
      );
}

closeSection();
if (failed.length > 0)
  console.log(`\nFailed:\n${failed.map((label) => `  ${label}`).join("\n")}`);
console.log(
  `\n${checked} checks, ${failed.length} failure(s), ${warnings ? `${warnings} warning(s), ` : ""}${skipped} non-document block(s) skipped`,
);
process.exit(failed.length > 0 ? 1 : 0);
