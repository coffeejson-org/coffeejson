import { createRequire } from "node:module";
import { expect, test } from "vitest";
import { type GearRegistry, gearRegistryIssues } from "../src/gear-registry";

const require = createRequire(import.meta.url);
const registry: GearRegistry = require("@coffeejson/core/registries/gear.json");

const withBrewer = (brewer: unknown) => ({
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

test("the shipped registry states its version", () => {
  expect(registry.version).toMatch(/^\d{4}-\d{2}-\d{2}$/);
});

test("an id the registry lacks passes, with or without brand and model", () => {
  for (const brewer of [
    { id: "not-a-product" },
    { id: "modbar-av", label: "Modbar AV", brand: "Modbar", model: "AV" },
  ])
    expect(gearRegistryIssues(withBrewer(brewer), registry)).toEqual([]);
});

test("a registered id, an alias and custom pass", () => {
  for (const brewer of [
    { id: "hario-v60", label: "Hario V60" },
    { id: "sage-bambino" },
    { id: "custom", label: "Modbar AV", brand: "Modbar", model: "AV" },
  ])
    expect(gearRegistryIssues(withBrewer(brewer), registry)).toEqual([]);
});

test("brand or model beside a registered id is reported", () => {
  expect(
    gearRegistryIssues(
      withBrewer({ id: "hario-v60", brand: "Hario" }),
      registry,
    ),
  ).toEqual([
    {
      path: "/recipes/0/brewer",
      message:
        'brand and model belong to gear the registry lacks, and the registry supplies them for "hario-v60"',
    },
  ]);
});

test("the grinder and the basket are looked up too", () => {
  const doc = withBrewer({ id: "hario-v60" });
  Object.assign(doc.recipes[0] as object, {
    basket: { id: "no-such-basket", brand: "Nobody" },
    grind: { grinder: { id: "comandante-c40", model: "C40" } },
  });
  expect(gearRegistryIssues(doc, registry).map((i) => i.path)).toEqual([
    "/recipes/0/grind/grinder",
  ]);
});

test("brand beside an id is reported once the registry carries it", () => {
  const doc = withBrewer({
    id: "brand-new-dripper",
    label: "Brand New Dripper",
    brand: "Brand New",
  });
  expect(gearRegistryIssues(doc, registry)).toEqual([]);
  const newer: GearRegistry = {
    version: "2099-01-01",
    gear: [
      ...registry.gear,
      {
        id: "brand-new-dripper",
        label: "Brand New Dripper",
        roles: ["brewer"],
        category: "dripper",
      },
    ],
  };
  expect(gearRegistryIssues(doc, newer).map((i) => i.path)).toEqual([
    "/recipes/0/brewer",
  ]);
});

test("a malformed document reports nothing rather than throwing", () => {
  for (const doc of [
    null,
    42,
    { recipes: 5 },
    { recipes: [null, 7, { brewer: "x", grind: 3 }, { brewer: { id: 9 } }] },
  ])
    expect(gearRegistryIssues(doc, registry)).toEqual([]);
});
