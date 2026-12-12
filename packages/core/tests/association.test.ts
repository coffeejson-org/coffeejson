import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { associate } from "../src/association";
import { documentJsonLd, normalize, scopeToRecipe } from "../src/index";
import { objItems, str } from "../src/json";

// The rule as the specification words it (Envelope § Association), kept apart
// from the index so neither can drift with the other.
const linear = (
  ids: readonly (string | null)[],
  ref: string | null,
): number[] => {
  const all = ids.map((_, i) => i);
  if (ref === null) return all;
  const hits = all.filter((i) => ids[i] === ref);
  return hits.length === 1 ? hits : [];
};

// Seeded, so a failure is the same failure on the next run.
const random = (seed: number) => () => {
  seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
  return seed / 2_147_483_648;
};

const POOL = [
  null,
  "",
  " ",
  "a",
  "A",
  "a ",
  "café",
  "café",
  "Å",
  "Å",
  "bean-1",
  "bean-10",
  "__proto__",
  "constructor",
];

test("generated collections with missing, repeated and unmatched ids agree with the rule", () => {
  const next = random(20_261_211);
  const pick = () => POOL[Math.floor(next() * POOL.length)]!;
  for (let round = 0; round < 2_000; round++) {
    const ids = Array.from({ length: Math.floor(next() * 13) }, pick);
    const members = ids.map((id, i) => ({ id, i }));
    const of = associate(members, (m) => m.id);
    for (const ref of POOL) {
      const want = linear(ids, ref);
      expect(of.all(ref).map((m) => m.i)).toEqual(want);
      expect(of.one(ref)?.i ?? null).toBe(want.length === 1 ? want[0] : null);
    }
  }
});

test("an id in another normalization form is another id", () => {
  const of = associate(["café"], (id) => id);
  expect(of.one("café")).toBe("café");
  expect(of.one("café")).toBeNull();
});

const root = fileURLToPath(new URL("../../..", import.meta.url));
const corpus = ["fixtures/valid", "recipes"].flatMap((dir) =>
  readdirSync(join(root, dir))
    .filter((f) => f.endsWith(".json") && f !== "catalog.json")
    .map((f) => [f, JSON.parse(readFileSync(join(root, dir, f), "utf8"))]),
);

test("every reference in the published documents resolves as the rule says", () => {
  let references = 0;
  for (const [name, doc] of corpus) {
    const { beans, recipes, tastings } = normalize(doc);
    const only = <T>(members: T[], ids: (string | null)[], ref: unknown) => {
      const hits = linear(ids, str(ref));
      return hits.length === 1 ? members[hits[0]!] : null;
    };
    const beanIds = beans.map((b) => b.id);
    const recipeIds = recipes.map((r) => r.id);
    for (const [i, raw] of objItems(doc.recipes).entries()) {
      expect(recipes[i]!.bean, name).toBe(only(beans, beanIds, raw.bean_ref));
      references++;
    }
    for (const [i, raw] of objItems(doc.tastings).entries()) {
      expect(tastings[i]!.bean, name).toBe(only(beans, beanIds, raw.bean_ref));
      expect(tastings[i]!.recipe, name).toBe(
        raw.recipe_ref === undefined
          ? null
          : only(recipes, recipeIds, raw.recipe_ref),
      );
      references++;
    }
  }
  expect(references).toBeGreaterThan(50);
});

/** `fill` a library with getters that count how often an `id` is read. */
const library = (beans: number, recipes: number, tastings: number) => {
  let reads = 0;
  const identified = (id: string, rest: object) =>
    Object.defineProperty({ ...rest }, "id", {
      enumerable: true,
      get: () => {
        reads++;
        return id;
      },
    });
  return {
    reads: () => reads,
    doc: {
      coffeejson: "1.0",
      beans: Array.from({ length: beans }, (_, i) =>
        identified(`bean-${i}`, { name: `B${i}` }),
      ),
      recipes: Array.from({ length: recipes }, (_, i) =>
        identified(`recipe-${i}`, {
          title: `T${i}`,
          coffee: { value: 15, unit: "gram" },
          water: { value: 250, unit: "gram" },
          bean_ref: `bean-${i % beans}`,
        }),
      ),
      tastings: Array.from({ length: tastings }, (_, i) => ({
        recipe_ref: `recipe-${i % recipes}`,
        bean_ref: `bean-${i % beans}`,
      })),
    },
  };
};

// A count and not a time, so the machine's load cannot fail it. Reading every
// member for every referrer took 200,000 reads and more here.
test.each([
  ["scopeToRecipe", (doc: unknown) => scopeToRecipe(doc, 5)],
  ["documentJsonLd", (doc: unknown) => documentJsonLd(doc)],
])("%s reads each id once, however many referrers there are", (_, run) => {
  const { doc, reads } = library(200, 1_000, 2_000);
  run(doc);
  expect(reads()).toBeGreaterThan(0);
  expect(reads()).toBeLessThanOrEqual(200 + 1_000);
});

test("the index reads each id once, however many references it answers", () => {
  let reads = 0;
  const members = Array.from({ length: 1_000 }, (_, i) => `id-${i}`);
  const of = associate(members, (id) => {
    reads++;
    return id;
  });
  for (let i = 0; i < 5_000; i++)
    expect(of.one(`id-${i % 1_000}`)).not.toBe(null);
  expect(reads).toBe(1_000);
});

test("a library's references cost about what the rest of the library costs", () => {
  const fastest = (work: () => unknown) =>
    Math.min(
      ...Array.from({ length: 5 }, () => {
        const start = performance.now();
        work();
        return performance.now() - start;
      }),
    );
  const { doc } = library(1_000, 5_000, 10_000);
  const plain = structuredClone({ ...doc });
  const unlinked = {
    ...plain,
    recipes: plain.recipes.map((r) => ({ ...r, bean_ref: undefined })),
    tastings: plain.tastings.map(() => ({})),
  };
  const ratio =
    fastest(() => normalize(plain)) / fastest(() => normalize(unlinked));
  expect(normalize(plain).tastings.every((t) => t.recipe && t.bean)).toBe(true);
  expect(ratio).toBeLessThan(40);
});
