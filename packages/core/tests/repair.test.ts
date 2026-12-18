import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { localized } from "../src/localize";
import { recipeAsRead } from "../src/repair";

const repo = fileURLToPath(new URL("../../..", import.meta.url));
const valid = join(repo, "fixtures", "valid");
const documents = readdirSync(valid)
  .filter((f) => f.endsWith(".json"))
  .map((f) => [f, JSON.parse(readFileSync(join(valid, f), "utf8"))] as const);

describe("a conformant document has nothing to repair", () => {
  test.each(documents)("%s comes back as the objects it holds", (_, doc) => {
    for (const recipe of doc.recipes ?? [])
      expect(recipeAsRead(recipe, undefined)).toBe(recipe);
  });
});

describe("a reader's locale picks the wording first", () => {
  const bag = documents.find(([f]) => f === "bilingual-bag.json")![1];
  test("a recipe reads as its localization words it", () => {
    expect(recipeAsRead(bag.recipes[0], "en")).toEqual(
      localized(bag.recipes[0], "en"),
    );
    expect(recipeAsRead(bag.recipes[0], "en")["title"]).toBe("4:6 Method");
  });
});

describe("a mass, brew water or a pressure at or below 0", () => {
  const gram = (value: number) => ({ value, unit: "gram" });
  const recipe = {
    title: "t",
    coffee: gram(15),
    water: gram(0),
    steps: [
      17,
      { kind: "bloom", at_s: 0, to_water: gram(0) },
      { at_s: 45, to_water: gram(250) },
    ],
    additions: [{ type: "ice", amount: gram(-1) }],
  };

  test("goes, and what held it stays in its place", () => {
    expect(recipeAsRead(recipe, undefined)).toEqual({
      title: "t",
      coffee: gram(15),
      steps: [
        17,
        { kind: "bloom", at_s: 0 },
        { at_s: 45, to_water: gram(250) },
      ],
      additions: [{ type: "ice" }],
    });
  });

  test("leaves an element with nothing to repair as the object it was", () => {
    const steps = recipeAsRead(recipe, undefined)["steps"] as unknown[];
    expect(steps[2]).toBe(recipe.steps[2]);
  });

  test("leaves the caller's document as it was", () => {
    const before = structuredClone(recipe);
    recipeAsRead(recipe, undefined);
    expect(recipe).toEqual(before);
  });
});

describe("a number in a grind's setting", () => {
  const grinder = { id: "comandante-c40" };
  test("becomes text, and the grind keeps its other members", () => {
    const recipe = { title: "t", grind: { grinder, setting: 6.5 } };
    expect(recipeAsRead(recipe, undefined)).toEqual({
      title: "t",
      grind: { grinder, setting: "6.5" },
    });
    expect(recipe.grind.setting).toBe(6.5);
  });

  test("a grind whose setting is text comes back as the object it was", () => {
    const recipe = { title: "t", grind: { grinder, setting: "22 clicks" } };
    expect(recipeAsRead(recipe, undefined)).toBe(recipe);
  });
});
