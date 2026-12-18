import { expect, test } from "vitest";
import {
  type CoffeeJSONDocument,
  decodeScanned,
  encodePayload,
  fmtClock,
  fmtMeasurement,
  formatRatio,
  normalize,
} from "../src/index";

// The README's end-to-end example, run. A sample nobody executes stops
// compiling unnoticed, and this is the one a first integration copies.
test("decode a share link and read a recipe", () => {
  const link = `https://coffeejson.org/r?d=${encodePayload({
    coffeejson: "1.0",
    recipes: [
      {
        title: "Everyday V60",
        method: "pour_over",
        coffee: { value: 15, unit: "gram" },
        water: { value: 250, unit: "gram" },
        steps: [
          {
            kind: "pour",
            at_s: 0,
            to_water: { value: 50, unit: "gram" },
            instruction: "Bloom",
          },
          {
            kind: "pour",
            at_s: 45,
            to_water: { value: 150, unit: "gram" },
            instruction: "First pour",
          },
          {
            kind: "pour",
            at_s: 90,
            to_water: { value: 250, unit: "gram" },
            instruction: "Final pour",
          },
        ],
      },
    ],
  })}`;

  const result = decodeScanned(link);
  if (!result.ok) throw new Error(result.error.kind);
  const recipe = normalize(result.document).recipes[0]!;

  const lines = [
    recipe.title,
    `${recipe.method} · ${fmtMeasurement(recipe.coffee)} → ${fmtMeasurement(recipe.water)} · ${formatRatio(recipe.ratio, recipe.ratioDerived)}`,
    ...recipe.steps.map(
      (s) => `${fmtClock(s.atS!)} ${s.text} → ${fmtMeasurement(s.toWater)}`,
    ),
  ];

  expect(lines).toEqual([
    "Everyday V60",
    "pour_over · 15 g → 250 g · 1 : 16.7",
    "0:00 Bloom → 50 g",
    "0:45 First pour → 150 g",
    "1:30 Final pour → 250 g",
  ]);
});

// The README's second example, over the three ways a recipe states its water.
// A recipe that states only a ratio must keep it, or the result has neither.
test.each([
  ["water", { water: { value: 300, unit: "gram" } }, undefined],
  ["ratio", { ratio: 15 }, 15],
  ["both", { water: { value: 300, unit: "gram" }, ratio: 15 }, undefined],
])(
  "change the dose of a recipe that states %s, and share it",
  (_, stated, ratio) => {
    const scannedText = `https://coffeejson.org/r?d=${encodePayload({
      coffeejson: "1.0",
      beans: [{ name: "Nano Challa", from_a_later_minor: 1 }],
      recipes: [{ title: "T", coffee: { value: 20, unit: "gram" }, ...stated }],
    })}`;

    const result = decodeScanned(scannedText);
    if (!result.ok) throw new Error(result.error.kind);

    const doc = structuredClone(result.document) as CoffeeJSONDocument;
    const recipe = doc.recipes![0]!;
    recipe.coffee = { value: 18, unit: "gram" };
    if (recipe.water) delete recipe.ratio;

    const link = `https://yourapp.example/r?d=${encodePayload(doc)}`;

    const shared = decodeScanned(link);
    if (!shared.ok) throw new Error(shared.error.kind);
    expect(shared.document.beans).toEqual(result.document.beans);
    const changed = shared.document.recipes![0] as Record<string, unknown>;
    expect(changed["coffee"]).toEqual({ value: 18, unit: "gram" });
    expect(changed["ratio"]).toBe(ratio);
  },
);
