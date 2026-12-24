import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { type Io, run } from "../src/cli.js";

const repo = fileURLToPath(new URL("../../..", import.meta.url));
const fixture = (...parts: string[]) => join(repo, "fixtures", ...parts);

type Files = Record<string, Uint8Array | string>;

function printed(argv: string[], files: Files = {}) {
  const out: string[] = [];
  const err: string[] = [];
  const io: Io = {
    out: (line) => out.push(line),
    err: (line) => err.push(line),
    readFile: (path) => {
      const inline = files[path];
      if (inline === undefined) return readFileSync(path);
      return typeof inline === "string" ? Buffer.from(inline) : inline;
    },
  };
  return { status: run(argv, io), out, err };
}

function cli(argv: string[], files: Files = {}) {
  const { status, out, err } = printed(argv, files);
  return { status, out: out.join("\n"), err: err.join("\n") };
}

const holdsControl = (line: string) =>
  Array.from(line).some((c) => {
    const code = c.codePointAt(0) ?? 0;
    return (
      code < 0x20 ||
      (code >= 0x7f && code <= 0x9f) ||
      code === 0x2028 ||
      code === 0x2029
    );
  });

describe("validate", () => {
  it.each(readdirSync(fixture("valid")))(
    "passes the valid fixture %s",
    (name) => {
      const r = cli(["validate", fixture("valid", name)]);
      expect(r).toMatchObject({
        status: 0,
        out: `${fixture("valid", name)}: valid`,
      });
    },
  );

  it.each(readdirSync(fixture("invalid")))(
    "fails the invalid fixture %s, by its decode kind or one line per issue",
    (name) => {
      const r = cli(["validate", fixture("invalid", name)]);
      expect(r.status).toBe(1);
      if (r.out === "") {
        expect(r.err).toMatch(/^error: [a-z_]+( \(.*\))?$/);
        return;
      }
      const lines = r.out.split("\n");
      for (const line of lines) expect(line).toMatch(/^\/\S*: [\w ]+: /);
      expect(r.err).toBe(
        `${fixture("invalid", name)}: ${lines.length} issue(s)`,
      );
    },
  );

  it("checks the authoring schema with --strict, once per failed object", () => {
    const file = fixture("valid", "forward-compat-unknown-fields.json");
    expect(cli(["validate", file]).status).toBe(0);
    const strict = cli(["validate", "--strict", file]);
    expect(strict.status).toBe(1);
    expect(strict.out).toBe(
      "/recipes/0: additionalProperties: must NOT have additional properties: crowd_rating, bean",
    );
  });

  const recipeDoc = (recipe: object) =>
    JSON.stringify({
      coffeejson: "1.3",
      recipes: [
        {
          title: "T",
          coffee: { value: 15, unit: "gram" },
          water: { value: 250, unit: "gram" },
          ...recipe,
        },
      ],
    });

  // The cases every validator runs, so this command and the Python one are
  // held to one list.
  const { vectors } = JSON.parse(
    readFileSync(fixture("warning", "warning-vectors.json"), "utf8"),
  ) as { vectors: { name: string; document: unknown; warnings: string[] }[] };
  // Not two sorted lists: a validator may warn of two things at one place, and
  // a vector names the place once.
  const expectPlaces = (warned: (string | undefined)[], stated: string[]) =>
    expect(new Set(warned)).toEqual(new Set(stated));
  it.each(vectors.map((v) => [v.name, v] as const))(
    "passes the warning vector %s, and warns where it says",
    (_, vector) => {
      for (const flags of [[], ["--strict"]]) {
        const r = cli(["validate", ...flags, "x.json"], {
          "x.json": JSON.stringify(vector.document),
        });
        expect(r.status).toBe(0);
        expect(r.out).toBe("x.json: valid");
        const warned = (r.err === "" ? [] : r.err.split("\n")).map(
          (line) => /^x\.json: warning: (\S+): ./.exec(line)?.[1],
        );
        expectPlaces(warned, vector.warnings);
      }
    },
  );

  it("compares the places of a warning vector as a set: one warned of twice is one place, and one too many or too few fails", () => {
    expectPlaces(["/a", "/a"], ["/a"]);
    expect(() => expectPlaces(["/a", "/b"], ["/a"])).toThrow();
    expect(() => expectPlaces([], ["/a"])).toThrow();
  });

  it("passes a ratio beside water by volume with no warning", () => {
    const r = cli(["validate", "x.json"], {
      "x.json": recipeDoc({
        water: { value: 225, unit: "milliliter" },
        ratio: 15,
        steps: [
          { to_water: { value: 45, unit: "gram" } },
          { to_water: { value: 225, unit: "milliliter" } },
        ],
      }),
    });
    expect(r.status).toBe(0);
    expect(r.out).toBe("x.json: valid");
    expect(r.err).toBe("");
  });

  it("keeps each warning on one line, whatever the file holds", () => {
    const shared = "a\u009b2J\u2028";
    const r = printed(["validate", "x.json"], {
      "x.json": JSON.stringify({
        coffeejson: "1.3",
        recipes: [
          {
            id: shared,
            title: "T",
            coffee: { value: 15, unit: "gram" },
            ratio: 16,
            steps: [{ at_s: 0 }],
            localizations: { "x\n\u001b[2Jy": { steps: [{}, {}] } },
          },
          {
            id: shared,
            title: "U",
            coffee: { value: 15, unit: "gram" },
            ratio: 16,
          },
        ],
      }),
    });
    const warned = r.err.filter((line) => line.includes(": warning: "));
    expect(warned).toHaveLength(3);
    expect(warned[0]).toMatch(
      /^x\.json: warning: \/recipes\/0\/localizations\/x\\u000a\\u001b\[2Jy\/steps: 2 for a recipe of 1 steps; /,
    );
    expect(warned[1]).toContain('"a\\u009b2J\\u2028" is on 2 recipes');
    expect([...r.out, ...r.err].filter(holdsControl)).toEqual([]);
  });

  it("leads an espresso recipe with no basis to a valid one: do what the warning says, and it is gone", () => {
    const shot = {
      title: "Shot",
      method: "espresso",
      coffee: { value: 18, unit: "gram" },
      yield: { value: 36, unit: "gram" },
    };
    const strict = (recipe: object) =>
      cli(["validate", "--strict", "x.json"], {
        "x.json": JSON.stringify({ coffeejson: "1.4", recipes: [recipe] }),
      });
    const mend =
      'set "basis" to "yield", give the drink\'s mass as "yield", and remove any "water" and "ratio"';
    // As first written, and as it stands once the schema's lines are followed.
    expect(strict(shot)).toMatchObject({ status: 1 });
    expect(strict(shot).err).toContain(mend);
    expect(strict({ ...shot, ratio: 2 })).toMatchObject({ status: 0 });
    expect(strict({ ...shot, ratio: 2 }).err).toContain(mend);
    expect(strict({ ...shot, basis: "yield" })).toEqual({
      status: 0,
      out: "x.json: valid",
      err: "",
    });
  });

  it("counts issues and not warnings", () => {
    const r = cli(["validate", "x.json"], {
      "x.json": recipeDoc({ method: "espresso", finish_s: -1 }),
    });
    expect(r.status).toBe(1);
    expect(r.out).toMatch(/^\/recipes\/0\/finish_s: minimum: /);
    expect(r.err).toMatch(/^x\.json: warning: .*\nx\.json: 1 issue\(s\)$/);
  });

  it("names a misspelled key with --strict", () => {
    const r = cli(["validate", "--strict", "x.json"], {
      "x.json": recipeDoc({ watr_temp: { value: 93, unit: "celsius" } }),
    });
    expect(r.out).toBe(
      "/recipes/0: additionalProperties: must NOT have additional properties: watr_temp",
    );
  });

  it("names two misspelled keys of one object on one line", () => {
    const r = cli(["validate", "--strict", "x.json"], {
      "x.json": recipeDoc({ watr: 1, ratioo: 2 }),
    });
    expect(r.out).toBe(
      "/recipes/0: additionalProperties: must NOT have additional properties: watr, ratioo",
    );
    expect(r.err).toBe("x.json: 1 issue(s)");
  });

  it("prints an unknown key that is not a plain name as a JSON string", () => {
    const hostile = "x\nfake.json: valid";
    const r = cli(["validate", "--strict", "x.json"], {
      "x.json": recipeDoc({
        [hostile]: 1,
        "\u001b[31m": 2,
        "a, b": 3,
        "": 4,
        plain_key: 5,
      }),
    });
    expect(r.status).toBe(1);
    expect(r.out).toBe(
      `/recipes/0: additionalProperties: must NOT have additional properties: ${JSON.stringify(hostile)}, "\\u001b[31m", "a, b", "", plain_key`,
    );
    expect(r.out).not.toContain("\u001b");
    expect(r.out.split("\n")).toHaveLength(1);
  });

  it("prints a path segment that is not a plain name as a JSON string", () => {
    const r = cli(["validate", "--strict", "x.json"], {
      "x.json": recipeDoc({
        localizations: { "ja\nfake.json: valid": { title: 5 } },
      }),
    });
    expect(r.out).toContain(
      '/recipes/0/localizations/"ja\\nfake.json: valid"/title: type: ',
    );
    for (const line of r.out.split("\n")) expect(line).toMatch(/^\//);
  });

  it("escapes a control character that a JSON string keeps, in a place and in a key", () => {
    const r = printed(["validate", "--strict", "x.json"], {
      "x.json": recipeDoc({
        "a\u009b2J": 1,
        lang: "ja",
        localizations: { "ja\u2028\u007f": { title: 5 } },
      }),
    });
    expect(r.status).toBe(1);
    expect(r.out).toContain(
      '/recipes/0: additionalProperties: must NOT have additional properties: "a\\u009b2J"',
    );
    expect(
      r.out.filter((line) =>
        line.startsWith(
          '/recipes/0/localizations/"ja\\u2028\\u007f"/title: type: ',
        ),
      ),
    ).toHaveLength(1);
    expect([...r.out, ...r.err].filter(holdsControl)).toEqual([]);
  });

  it("does not report a misspelled gear id, which the registry lacks", () => {
    const r = cli(["validate", "--strict", "x.json"], {
      "x.json": recipeDoc({ brewer: { id: "hario-v06" } }),
    });
    expect(r).toMatchObject({ status: 0, out: "x.json: valid" });
  });

  it("lists the allowed values of a short closed set", () => {
    const r = cli(["validate", "--strict", "x.json"], {
      "x.json": recipeDoc({ coffee: { value: 15, unit: "g" } }),
    });
    expect(r.out).toBe(
      "/recipes/0/coffee/unit: enum: must be equal to one of the allowed values: gram, ounce",
    );
  });

  it("lists no values for a closed set of more than twelve", () => {
    const r = cli(["validate", "--strict", "x.json"], {
      "x.json": recipeDoc({ steps: [{ kind: "splash" }] }),
    });
    expect(r.out).toBe(
      "/recipes/0/steps/0/kind: enum: must be equal to one of the allowed values",
    );
  });

  const gearDoc = (brewer: object) =>
    JSON.stringify({
      coffeejson: "1.3",
      recipes: [
        {
          title: "T",
          coffee: { value: 15, unit: "gram" },
          water: { value: 250, unit: "gram" },
          brewer,
        },
      ],
    });

  it("passes an unregistered gear id with --strict, with or without brand and model", () => {
    for (const brewer of [
      { id: "not-a-product" },
      { id: "modbar-av", label: "Modbar AV", brand: "Modbar", model: "AV" },
    ]) {
      const files = { "x.json": gearDoc(brewer) };
      expect(cli(["validate", "x.json"], files).status).toBe(0);
      expect(cli(["validate", "--strict", "x.json"], files).status).toBe(0);
    }
  });

  it("reports brand beside a registered gear id with --strict", () => {
    const strict = cli(["validate", "--strict", "x.json"], {
      "x.json": gearDoc({ id: "hario-v60", brand: "Hario" }),
    });
    expect(strict.status).toBe(1);
    expect(strict.out).toBe(
      '/recipes/0/brewer: registry: brand and model belong to gear the registry lacks, and the registry supplies them for "hario-v60"',
    );
  });

  it("passes a registered id with its label, and custom gear, with --strict", () => {
    for (const brewer of [
      { id: "hario-v60", label: "Hario V60" },
      { id: "custom", label: "Modbar AV", brand: "Modbar", model: "AV" },
    ])
      expect(
        cli(["validate", "--strict", "x.json"], { "x.json": gearDoc(brewer) })
          .status,
      ).toBe(0);
  });

  it("reports a wrapped failure once, by the keyword that failed", () => {
    const r = cli([
      "validate",
      fixture("invalid", "espresso-missing-yield.json"),
    ]);
    expect(r.out).toMatch(/^\/recipes\/0: required: /);
    expect(r.out).not.toMatch(/: if: /);
  });

  it("reads a file that begins with a byte-order mark", () => {
    const r = cli(["validate", fixture("transport", "bom-prefixed-file.json")]);
    expect(r.status).toBe(0);
  });

  it("refuses a file that is not UTF-8 by its decode kind", () => {
    const r = cli(["validate", "x.json"], {
      "x.json": Uint8Array.from([0x7b, 0xff, 0x7d]),
    });
    expect(r).toMatchObject({ status: 1, err: "error: not_utf8" });
  });

  it("refuses JSON that is not a document by its decode kind", () => {
    const r = cli(["validate", "x.json"], { "x.json": '{"title":"V60"}' });
    expect(r.status).toBe(1);
    expect(r.err).toMatch(/^error: not_a_document \(.+\)$/);
  });

  it.each([
    [
      "a trailing comma",
      '{ "coffeejson": "1.3", "recipes": [ { "title": "V60" }, ] }',
      /^error: not_json \(.+\)$/,
    ],
    [
      "a recipe with no envelope around it",
      '{ "title": "V60", "coffee": { "value": 15, "unit": "gram" } }',
      /^error: not_a_document \(no "coffeejson" member\)$/,
    ],
    [
      "a version written as a number",
      '{ "coffeejson": 1.3, "recipes": [ { "title": "V60" } ] }',
      /^error: not_a_document \("coffeejson" is not a string\)$/,
    ],
    [
      "a list where the document belongs",
      '[ { "title": "V60" } ]',
      /^error: not_a_document \(.*not an object\)$/,
    ],
    [
      "a singular recipe member",
      '{ "coffeejson": "1.3", "recipe": { "title": "V60" } }',
      /^error: empty_document \(.*"beans".*"recipes".*\)$/,
    ],
    [
      "a version with a patch number",
      '{ "coffeejson": "1.3.0", "recipes": [ { "title": "V60" } ] }',
      /^error: unsupported_version \(1\.3\.0: .*MAJOR\.MINOR.*\)$/,
    ],
  ])("says what is wrong with %s", (_, text, line) => {
    const r = cli(["validate", "x.json"], { "x.json": text });
    expect(r.status).toBe(1);
    expect(r.out).toBe("");
    expect(r.err).toMatch(line);
  });

  it("gives a major it does not read as the version alone", () => {
    const r = cli(["validate", "x.json"], {
      "x.json": '{ "coffeejson": "2.0", "recipes": [ { "title": "V60" } ] }',
    });
    expect(r).toMatchObject({
      status: 1,
      err: "error: unsupported_version (2.0)",
    });
  });

  it("keeps a reason on one line, whatever the file holds", () => {
    const r = cli(["validate", "x.json"], {
      "x.json": '{ "coffeejson": "1.3\\n\\u001b[2Jx" }',
    });
    expect(r.status).toBe(1);
    expect(r.err.split("\n")).toHaveLength(1);
    expect(r.err).not.toContain("\u001b");
  });

  it("reports a missing file as an error, not a crash", () => {
    const r = cli(["validate", join(repo, "no-such-file.json")]);
    expect(r.status).toBe(1);
    expect(r.err).toMatch(/^error: ENOENT/);
  });

  describe("several files in one run", () => {
    const files = {
      "a.json": recipeDoc({}),
      "b.json": recipeDoc({ coffee: { value: 15, unit: "milliliter" } }),
      "c.json": Uint8Array.from([0x7b, 0xff, 0x7d]),
      "d.json": '{"title":"V60"}',
      "e.json": recipeDoc({}),
    };

    it("exits 0 and prints a line for each file when all are valid", () => {
      expect(cli(["validate", "a.json", "e.json"], files)).toEqual({
        status: 0,
        out: "a.json: valid\ne.json: valid",
        err: "",
      });
    });

    it("checks every file and exits 1 when one fails, wherever it is", () => {
      for (const order of [
        ["b.json", "a.json", "e.json"],
        ["a.json", "e.json", "b.json"],
      ]) {
        const r = cli(["validate", ...order], files);
        expect(r.status).toBe(1);
        expect(r.out).toContain("a.json: valid");
        expect(r.out).toContain("e.json: valid");
        expect(r.err).toBe("b.json: 1 issue(s)");
      }
    });

    it("names the file it cannot read and goes on to the next", () => {
      const missing = join(repo, "no-such-file.json");
      const r = cli(["validate", "c.json", missing, "d.json", "e.json"], files);
      expect(r.status).toBe(1);
      expect(r.out).toBe("e.json: valid");
      const [c, gone, d] = r.err.split("\n");
      expect(c).toBe("c.json: error: not_utf8");
      expect(gone).toContain(`${missing}: error: ENOENT`);
      expect(d).toMatch(/^d\.json: error: not_a_document \(.+\)$/);
    });

    it("applies --strict to every file", () => {
      const strictOnly = { "x.json": recipeDoc({ watr: 1 }), ...files };
      const argv = ["x.json", "a.json", "x.json"];
      expect(cli(["validate", ...argv], strictOnly).status).toBe(0);
      const r = cli(["validate", "--strict", ...argv], strictOnly);
      expect(r.status).toBe(1);
      expect(r.err).toBe("x.json: 1 issue(s)\nx.json: 1 issue(s)");
    });
  });
});

const vectors: {
  name: string;
  input: string;
  expect: "document" | "reject";
  kind?: string;
  document?: unknown;
}[] = JSON.parse(
  readFileSync(fixture("transport", "scan-vectors.json"), "utf8"),
).vectors;

describe("decode", () => {
  it.each(vectors.map((v) => [v.name, v] as const))(
    "meets the scan vector %s",
    (_, v) => {
      const r = cli(["decode", v.input]);
      if (v.expect === "document") {
        expect(r.status).toBe(0);
        expect(JSON.parse(r.out)).toEqual(v.document);
      } else if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(v.input.trimStart())) {
        expect(r.status).toBe(1);
        expect(r.err).toMatch(new RegExp(`^error: ${v.kind}( |$)`));
      } else {
        // Text with no scheme is read as a bare payload, as the Python CLI reads it.
        expect(r.status).toBe(1);
        expect(r.err).toMatch(/^error: /);
      }
    },
  );

  it("reads a bare payload as well as a link", () => {
    const link = vectors.find((v) => v.name === "own-host")!;
    const payload = new URL(link.input).searchParams.get("d")!;
    expect(cli(["decode", payload]).out).toBe(cli(["decode", link.input]).out);
  });
});

describe("encode", () => {
  const file = fixture("valid", "action-duration.json");
  const doc = JSON.parse(readFileSync(file, "utf8"));

  it.each([[[]], [["--compress"]]])(
    "round-trips through decode %j",
    (flags) => {
      const encoded = cli(["encode", file, ...flags]);
      expect(encoded.status).toBe(0);
      expect(JSON.parse(cli(["decode", encoded.out]).out)).toEqual(doc);
    },
  );

  it("writes a compressed payload as a zlib stream", () => {
    const payload = cli(["encode", file, "--compress"]).out;
    expect(Buffer.from(payload, "base64url")[0]).toBe(0x78);
  });

  it("prints a share URL on the given host", () => {
    expect(cli(["encode", file, "--url"]).out).toMatch(
      /^https:\/\/coffeejson\.org\/r\?d=[\w-]+$/,
    );
    expect(cli(["encode", file, "--url", "--host", "example.org"]).out).toMatch(
      /^https:\/\/example\.org\/r\?d=/,
    );
  });

  it("drops null members, since absence is the null", () => {
    const r = cli(["encode", "x.json"], {
      "x.json": '{"coffeejson":"1.2","recipes":[{"title":"V60","notes":null}]}',
    });
    expect(JSON.parse(cli(["decode", r.out]).out)).toEqual({
      coffeejson: "1.2",
      recipes: [{ title: "V60" }],
    });
  });

  it("refuses a document a share payload cannot carry", () => {
    const big = JSON.stringify({
      coffeejson: "1.2",
      recipes: [{ title: "x".repeat(9000) }],
    });
    const r = cli(["encode", "big.json"], { "big.json": big });
    expect(r.status).toBe(1);
    expect(r.err).toMatch(
      /^error: the document is \d+ bytes of JSON; a share payload carries at most 8192$/,
    );
  });
});

describe("usage", () => {
  it.each([
    [[]],
    [["brew"]],
    [["validate"]],
    [["decode", "a", "b"]],
    [["encode", "a.json", "b.json"]],
    [["encode", "a.json", "--zip"]],
  ])("exits 2 on %j", (argv) => {
    const r = cli(argv);
    expect(r.status).toBe(2);
    expect(r.err).toMatch(/^usage: coffeejson/);
  });

  it("prints help on --help", () => {
    expect(cli(["--help"])).toMatchObject({ status: 0 });
  });
});
