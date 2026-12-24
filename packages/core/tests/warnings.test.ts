import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { documentWarnings } from "../src/warnings";

const repo = fileURLToPath(new URL("../../..", import.meta.url));
const gram = (value: number) => ({ value, unit: "gram" });
const ml = (value: number) => ({ value, unit: "milliliter" });
const recipe = (members: object) => ({
  coffeejson: "1.3",
  recipes: [{ title: "T", coffee: gram(15), ...members }],
});
const steps = (...to: object[]) =>
  recipe({ ratio: 16, steps: to.map((to_water) => ({ to_water })) });
const paths = (doc: unknown) => documentWarnings(doc).map((w) => w.path);
const messageAt = (doc: unknown, path: string) =>
  documentWarnings(doc).find((w) => w.path === path)?.message;

// Where a validator warns is in fixtures/warning/, for every validator to run.
// What follows it is this package's own: the words of each warning, and the
// documents a schema rejects, which no vector holds.
describe("the warning vectors: a warning at each place a vector names, and at no other", () => {
  const { vectors } = JSON.parse(
    readFileSync(join(repo, "fixtures/warning/warning-vectors.json"), "utf8"),
  ) as { vectors: { name: string; document: unknown; warnings: string[] }[] };
  // Not two sorted lists: a validator may warn of two things at one place, and
  // a vector names the place once.
  const expectPlaces = (warned: string[], stated: string[]) =>
    expect(new Set(warned)).toEqual(new Set(stated));
  test.each(vectors.map((v) => [v.name, v] as const))("%s", (_, vector) => {
    expectPlaces(paths(vector.document), vector.warnings);
  });

  test("the places are compared as a set: one warned of twice is one place, and one too many or too few fails", () => {
    expectPlaces(["/a", "/a"], ["/a"]);
    expect(() => expectPlaces(["/a", "/b"], ["/a"])).toThrow();
    expect(() => expectPlaces([], ["/a"])).toThrow();
  });
});

test("espresso without a yield basis says how it is read", () => {
  expect(
    messageAt(
      recipe({ method: "espresso", water: gram(36) }),
      "/recipes/0/method",
    ),
  ).toMatch(/reads a water-basis recipe/);
  expect(
    messageAt(
      recipe({ method: "espresso", basis: "espresso", yield: gram(36) }),
      "/recipes/0/method",
    ),
  ).toMatch(/derives it from the quantities/);
});

test("an espresso recipe whose basis is not text is read on the water basis, and the warning says so", () => {
  for (const basis of [5, null, ["yield"]]) {
    const [warning] = documentWarnings(
      recipe({ method: "espresso", basis, water: gram(36) }),
    );
    expect(warning?.message).toMatch(/reads a water-basis recipe/);
  }
});

// The schema forbids both "water" and "ratio" on a yield basis, so a message
// that named one of them would lead from this warning to an error.
test("the espresso warning ends with the whole mend, and the mend ends the warning", () => {
  const mend =
    '; set "basis" to "yield", give the drink\'s mass as "yield", and remove any "water" and "ratio"';
  for (const members of [
    { yield: gram(36) },
    { yield: gram(36), ratio: 2 },
    { water: gram(36) },
    { water: gram(36), ratio: 2, basis: "water" },
    { yield: gram(36), basis: "espresso" },
  ])
    expect(
      messageAt(
        recipe({ method: "espresso", ...members }),
        "/recipes/0/method",
      )?.endsWith(mend),
      JSON.stringify(members),
    ).toBe(true);
  expect(
    paths(recipe({ method: "espresso", basis: "yield", yield: gram(36) })),
  ).toEqual([]);
});

test("a falling target is shown on the scale each was stated in", () => {
  expect(documentWarnings(steps(ml(150), gram(100)))).toEqual([
    {
      path: "/recipes/0/steps/1/to_water",
      message:
        "100 gram is lower than an earlier target, 150 milliliter; a target counts all the water so far, so add up a source's per-pour amounts",
    },
  ]);
  expect(paths(steps(gram(100), ml(90), ml(150)))).toEqual([
    "/recipes/0/steps/1/to_water",
  ]);
});

test("a to_water at or below 0 is no target: neither low, nor what a later one is held against", () => {
  expect(paths(steps(gram(50), gram(0), gram(250)))).toEqual([]);
  expect(paths(steps(gram(50), gram(-10), gram(250)))).toEqual([]);
  expect(
    paths(steps(gram(50), { min: 0, max: 40, unit: "gram" }, gram(250))),
  ).toEqual([]);
  expect(paths(steps(gram(50), gram(0), gram(40)))).toEqual([
    "/recipes/0/steps/2/to_water",
  ]);
});

test("a to_water with a value is held at that value, whatever bounds stand beside it", () => {
  const beside = (min: number, max: number) => ({
    value: 250,
    min,
    max,
    unit: "gram",
  });
  expect(paths(steps(gram(300), beside(0, 300)))).toEqual([
    "/recipes/0/steps/1/to_water",
  ]);
  expect(paths(steps(beside(0, 300), gram(200)))).toEqual([
    "/recipes/0/steps/1/to_water",
  ]);
  expect(paths(steps(gram(270), beside(260, 300)))).toEqual([
    "/recipes/0/steps/1/to_water",
  ]);
});

test("a finish time outside its window says which window", () => {
  const timed = (finish_s: number, finish_window_s: object) =>
    recipe({ ratio: 16, finish_s, finish_window_s });
  expect(documentWarnings(timed(40, { min: 25, max: 30 }))).toEqual([
    {
      path: "/recipes/0/finish_s",
      message:
        "40 lies outside finish_window_s, 25 to 30; one of the two was probably edited without the other",
    },
  ]);
  expect(messageAt(timed(20, { min: 25 }), "/recipes/0/finish_s")).toMatch(
    /at least 25/,
  );
  expect(messageAt(timed(200, { max: 180 }), "/recipes/0/finish_s")).toMatch(
    /at most 180/,
  );
  // A window that states no bound, which the schema rejects, holds any time.
  expect(paths(timed(40, {}))).toEqual([]);
});

test("a finish time on either bound of its window, or inside it, draws no warning", () => {
  for (const finish_s of [25, 27, 30])
    expect(
      paths(
        recipe({ ratio: 16, finish_s, finish_window_s: { min: 25, max: 30 } }),
      ),
    ).toEqual([]);
});

test("water by volume with no ratio, and a ratio beside water by mass, draw no warning", () => {
  expect(paths(recipe({ water: ml(225) }))).toEqual([]);
  expect(paths(recipe({ water: gram(240), ratio: 16 }))).toEqual([]);
});

test("an id that two elements share is named at each of them", () => {
  const doc = {
    coffeejson: "1.0",
    recipes: [
      { id: "v60", title: "A" },
      { id: "v60", title: "B" },
      { id: "v61", title: "C" },
    ],
  };
  expect(paths(doc)).toEqual(["/recipes/0/id", "/recipes/1/id"]);
  expect(messageAt(doc, "/recipes/1/id")).toMatch(/^"v60" is on 2 recipes; /);
});

test("a reference that matches no id says where it looked", () => {
  const doc = {
    coffeejson: "1.0",
    beans: [{ id: "a", name: "A" }],
    recipes: [{ id: "r", title: "T", bean_ref: "b" }],
    tastings: [{ recipe_ref: "s", bean_ref: "a" }],
  };
  expect(paths(doc)).toEqual(["/recipes/0/bean_ref", "/tastings/0/recipe_ref"]);
  expect(messageAt(doc, "/recipes/0/bean_ref")).toMatch(
    /^"b" matches no id in beans, /,
  );
  expect(messageAt(doc, "/tastings/0/recipe_ref")).toMatch(
    /^"s" matches no id in recipes, /,
  );
});

test("localized steps of another length say both counts, under the tag as a pointer token", () => {
  const doc = recipe({
    lang: "ja",
    steps: [{ at_s: 0 }, { at_s: 30 }, { at_s: 60 }],
    localizations: {
      en: { steps: [{ instruction: "a" }, { instruction: "b" }] },
      "x/y~z": { steps: [{}] },
      fr: { steps: [] },
      de: { steps: [{}, {}, {}] },
    },
  });
  expect(paths(doc)).toEqual([
    "/recipes/0/localizations/en/steps",
    "/recipes/0/localizations/x~1y~0z/steps",
  ]);
  expect(messageAt(doc, "/recipes/0/localizations/en/steps")).toMatch(
    /^2 for a recipe of 3 steps; /,
  );
});

test("any JSON value is accepted", () => {
  for (const junk of [
    null,
    1,
    "x",
    [],
    { recipes: {} },
    { recipes: [null, 3, { steps: [null, { to_water: 5 }] }] },
    {
      beans: "x",
      recipes: [{ id: 5, bean_ref: {}, localizations: 5, steps: "x" }],
      tastings: [null, { id: [], recipe_ref: 7, bean_ref: null }],
    },
    { recipes: [{ localizations: { en: 5, ja: { steps: "x" } } }] },
  ])
    expect(documentWarnings(junk)).toEqual([]);
});

test("no corpus document warns", () => {
  const dir = join(repo, "recipes");
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".json")))
    expect(
      documentWarnings(JSON.parse(readFileSync(join(dir, f), "utf8"))),
      f,
    ).toEqual([]);
});
