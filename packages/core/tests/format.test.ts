import { createRequire } from "node:module";
import { describe, expect, test } from "vitest";
import {
  additionLine,
  fmtClock,
  fmtFinish,
  fmtMeasurement,
  fmtStepTime,
  formatRatio,
  gearLabel,
  methodLabel,
  regionLabel,
  unitSymbol,
} from "../src/format";
import { gearLabelsFor } from "../src/gear-labels";
import type { GearRegistry } from "../src/gear-registry";
import { defaultLabels, mergeLabels } from "../src/labels";
import { type NormalizedRecipe, normalize } from "../src/normalize";

const require = createRequire(import.meta.url);
const registry: GearRegistry = require("@coffeejson/core/registries/gear.json");

test("fmtMeasurement renders known units and drops unknown ones", () => {
  expect(fmtMeasurement({ value: 250, unit: "gram" })).toBe("250 g");
  expect(fmtMeasurement({ value: 93, unit: "celsius" })).toBe("93 °C");
  expect(fmtMeasurement({ value: 9, unit: "bar" })).toBe("9 bar");
  expect(fmtMeasurement({ value: 1, unit: "parsec" })).toBe("");
  expect(fmtMeasurement(null)).toBe("");
  expect(fmtMeasurement(undefined)).toBe("");
});

test("fmtClock", () => {
  expect(fmtClock(0)).toBe("0:00");
  expect(fmtClock(135)).toBe("2:15");
});

// One definition on purpose. Three render surfaces print a step's time column,
// and a placeholder defined three times can drift three ways.
test("fmtStepTime renders the clock for a timed step", () => {
  expect(fmtStepTime(0)).toBe("0:00");
  expect(fmtStepTime(135)).toBe("2:15");
});

test("fmtStepTime renders the placeholder for an untimed step", () => {
  expect(fmtStepTime(null)).toBe("—");
});

test("formatRatio: integers plain, fractions to one decimal, .0 stripped, null empty", () => {
  expect(formatRatio(15)).toBe("1 : 15");
  expect(formatRatio(47 / 19)).toBe("1 : 2.5");
  expect(formatRatio(15.04)).toBe("1 : 15");
  expect(formatRatio(null)).toBe("");
});

test("formatRatio: a derived ratio is marked as an approximation", () => {
  expect(formatRatio(250 / 15, true)).toBe("≈ 1 : 16.7");
  expect(formatRatio(null, true)).toBe("");
});

describe("additionLine shows every member an addition states", () => {
  const line = (a: object, labels = defaultLabels) =>
    additionLine(
      normalize({
        coffeejson: "1.3",
        recipes: [{ title: "t", additions: [a] }],
      }).recipes[0]!.additions[0]!,
      labels,
    );
  test("type, amount, temperature and note", () => {
    expect(
      line({
        type: "milk",
        amount: { value: 60, unit: "gram" },
        temperature: { value: 65, unit: "celsius" },
        note: "steamed",
      }),
    ).toBe("milk · 60 g · 65 °C · steamed");
  });
  test("ice with no amount keeps its label and note", () => {
    expect(line({ type: "ice", note: "to fill the glass" })).toBe(
      "Ice · to fill the glass",
    );
  });
  test("a type the labels name reads as the label, and any other as itself", () => {
    const labels = mergeLabels({ additionKinds: { milk: "ミルク" } });
    expect(line({ type: "milk" }, labels)).toBe("ミルク");
    expect(line({ type: "house cordial" }, labels)).toBe("house cordial");
    expect(line({ type: "constructor" }, labels)).toBe("constructor");
    expect(line({ amount: { value: 5, unit: "gram" } }, labels)).toBe(
      "Other · 5 g",
    );
  });
});

test("gearLabel: label wins, then brand+model, then id, tolerant of garbage", () => {
  expect(gearLabel({ id: "g1", label: "Comandante" })).toBe("Comandante");
  expect(gearLabel({ id: "b1", brand: "Hario", model: "V60" })).toBe(
    "Hario V60",
  );
  expect(gearLabel({ id: "only-id" })).toBe("only-id");
  expect(gearLabel({})).toBe("");
  expect(gearLabel(undefined)).toBe("");
  expect(gearLabel("junk")).toBe("");
  expect(gearLabel({ brand: 42, model: null, id: true })).toBe("");
});

test("gearLabel: a known id resolves against the registry, and variant rides along", () => {
  // The id is the wire form; the display string is the edge. A document naming
  // registered gear carries no label, so without the lookup this renders a slug.
  expect(gearLabel({ id: "hario-v60" })).toBe("Hario V60");
  expect(gearLabel({ id: "kalita-wave", variant: "185" })).toBe(
    "Kalita Wave 185",
  );
  expect(gearLabel({ id: "comandante-c40", variant: "MK4" })).toBe(
    "Comandante C40 MK4",
  );
  // An alias resolves to the same product.
  expect(gearLabel({ id: "sage-bambino" })).toBe("Breville Bambino");
  // A known id wins over a producer's own label — that is what "localized at the
  // edges" means — while custom and unrecognized ids still fall back to it.
  expect(gearLabel({ id: "hario-v60", label: "ドリッパー01（V60）" })).toBe(
    "Hario V60",
  );
  expect(gearLabel({ id: "custom", label: "Modbar", variant: "AV" })).toBe(
    "Modbar AV",
  );
  expect(gearLabel({ id: "modbar-av", brand: "Modbar", model: "AV" })).toBe(
    "Modbar AV",
  );
  // A consumer's own map overrides the registry's neutral label.
  expect(
    gearLabel(
      { id: "hario-v60", variant: "02" },
      { "hario-v60": "ハリオ V60" },
    ),
  ).toBe("ハリオ V60 02");
  expect(gearLabel({ id: "hario-v60", variant: "" })).toBe("Hario V60");
});

test("gearLabel: a corrected gear id still resolves under the id it replaced", () => {
  for (const [published, corrected, label] of [
    ["lelit-mara-x", "lelit-marax", "Lelit MaraX"],
    ["mahlkonig-e80", "mahlkonig-e80s", "Mahlkönig E80S"],
    [
      "slayer-single-group",
      "slayer-espresso-single-group",
      "Slayer Espresso Single Group",
    ],
    ["timemore-b75", "timemore-crystal-eye-b75", "Timemore Crystal Eye B75"],
    ["timemore-c3", "timemore-chestnut-c3", "Timemore Chestnut C3"],
    ["wafo-spirit", "wafo-soe-spirit", "Wafo SOE/SPIRIT basket"],
  ] as const) {
    expect(gearLabel({ id: published })).toBe(label);
    expect(gearLabel({ id: corrected })).toBe(label);
  }
});

test("gearLabel: an alias the registry removed reads as an unknown id", () => {
  expect(gearLabel({ id: "toddy" })).toBe("toddy");
  expect(gearLabel({ id: "wafo-basket" })).toBe("wafo-basket");
});

test("fmtFinish: one time, a window, one bound, and both", () => {
  const at = (finishS: number | null, finishWindowS: object | null = null) =>
    fmtFinish({ finishS, finishWindowS } as NormalizedRecipe);
  expect(at(210)).toBe("3:30");
  expect(at(null, { min: 150, max: 180 })).toBe("2:30–3:00");
  expect(at(null, { min: null, max: 180 })).toBe("≤3:00");
  expect(at(null, { min: 25, max: null })).toBe("0:25+");
  expect(at(27, { min: 25, max: 30 })).toBe("0:27 (0:25–0:30)");
  expect(at(null)).toBe("");
});

test("gearLabel: a blank label states nothing, and `custom` is never a name", () => {
  for (const label of ["", " ", "\u3000\n"]) {
    expect(gearLabel({ id: "custom", label, variant: "02" })).toBe("");
    // A blank label must not swallow the brand and model behind it.
    expect(
      gearLabel({ id: "custom", label, brand: "Acme", model: "Mill" }),
    ).toBe("Acme Mill");
    expect(gearLabel({ id: "not-registered", label })).toBe("not-registered");
  }
  // `custom` is the escape hatch for off-registry gear, never a product name.
  expect(gearLabel({ id: "custom", variant: "02" })).toBe("");
  expect(gearLabel({ id: "not-registered", variant: "02" })).toBe(
    "not-registered 02",
  );
});

test("gearLabel: an id naming an Object.prototype member misses the map", () => {
  // `id` comes off the wire, so the lookup must not reach the prototype chain.
  expect(gearLabel({ id: "constructor", variant: "01" })).toBe(
    "constructor 01",
  );
  expect(gearLabel({ id: "toString", label: "My Dripper" })).toBe("My Dripper");
  expect(gearLabel({ id: "valueOf" })).toBe("valueOf");
  expect(gearLabelsFor("constructor")).toBe(gearLabelsFor("en"));
});

test("gearLabel: a stated label takes the variant only when it does not name it", () => {
  // 03-recipe.md § Gear object: for custom and unknown ids the label is shown as
  // written, and the variant joins it only when the label leaves it out.
  expect(
    gearLabel({ id: "custom", label: "Hario V60 02", variant: "02" }),
  ).toBe("Hario V60 02");
  expect(
    gearLabel({ id: "not-registered", label: "Bench dripper", variant: "L" }),
  ).toBe("Bench dripper L");
  // The match is bounded: the `S` inside "Switch" is not the variant `S`, and a
  // label that names it without spaces around it still counts.
  expect(
    gearLabel({ id: "custom", label: "Switch dripper", variant: "S" }),
  ).toBe("Switch dripper S");
  expect(
    gearLabel({ id: "x-unknown", label: "ドリッパー01（V60）", variant: "01" }),
  ).toBe("ドリッパー01（V60）");
  expect(gearLabel({ id: "custom", label: "Bench 185B", variant: "185" })).toBe(
    "Bench 185B 185",
  );
  // A name built from brand and model gets the variant.
  expect(
    gearLabel({
      id: "not-registered",
      brand: "Modbar",
      model: "AV",
      variant: "2",
    }),
  ).toBe("Modbar AV 2");
  expect(gearLabel({ id: "not-registered", variant: "2" })).toBe(
    "not-registered 2",
  );
});

test("gearLabelsFor: a language tag narrows before it falls back", () => {
  expect(gearLabelsFor("en")["hario-v60"]).toBe("Hario V60");
  expect(gearLabelsFor("ja-JP")).toBe(gearLabelsFor("ja"));
  expect(gearLabelsFor("fr")).toBe(gearLabelsFor("en"));
  expect(gearLabelsFor(undefined)).toBe(gearLabelsFor("en"));
  expect(gearLabelsFor("")).toBe(gearLabelsFor("en"));
});

test("gearLabelsFor: a language shows the maker's name in it where the registry has one, else the label", () => {
  const languages = new Set(
    registry.gear.flatMap((e) => Object.keys(e.names ?? {})),
  );
  expect(languages.has("ja")).toBe(true);
  for (const lang of languages) {
    const labels = gearLabelsFor(lang);
    for (const e of registry.gear) {
      const shown = e.names?.[lang]?.name ?? e.label;
      for (const id of [e.id, ...(e.aliases ?? [])]) {
        expect(labels[id], `${lang} ${id}`).toBe(shown);
        expect(gearLabelsFor("en")[id], `en ${id}`).toBe(e.label);
      }
    }
  }
});

test("methodLabel maps known slugs, unknown → Other, absent → empty", () => {
  expect(methodLabel("pour_over")).toBe("Pour-over");
  expect(methodLabel("espresso")).toBe("Espresso");
  expect(methodLabel("__proto__")).toBe("Other");
  expect(methodLabel(undefined)).toBe("");
  expect(methodLabel(null)).toBe("");
});

test("unitSymbol is the loose single-symbol lookup used by summary", () => {
  expect(unitSymbol("gram")).toBe("g");
  expect(unitSymbol("parsec")).toBe("");
  expect(unitSymbol(undefined)).toBe("");
});

test("regionLabel resolves ISO codes and passes through junk without throwing", () => {
  expect(regionLabel("CO")).toBe("Colombia");
  expect(regionLabel("Colombia")).toBe("Colombia"); // non-ISO: passthrough, no RangeError
});

test("dictionary lookups are immune to __proto__/constructor keys", () => {
  expect(fmtMeasurement({ value: 1, unit: "__proto__" })).toBe("");
  expect(fmtMeasurement({ value: 1, unit: "constructor" })).toBe("");
  expect(unitSymbol("__proto__")).toBe("");
  expect(methodLabel("__proto__")).toBe("Other");
  expect(methodLabel("constructor")).toBe("Other");
});

// Assembled from the five closed `unit` enums, so a unit the schema gains lands
// here and the suite reports whether the formatter caught up. One the display
// table omits renders as nothing — how a measurement disappears from a card.
const SCHEMA_UNITS = [
  "gram",
  "ounce",
  "milliliter",
  "celsius",
  "fahrenheit",
  "bar",
  "meter",
  "foot",
] as const;

// Every SCHEMA_UNITS entry must appear: a missing one means the formatter
// deletes that unit.
const EXPECTED_SYMBOL: Record<string, string> = {
  gram: "g",
  ounce: "oz",
  milliliter: "mL",
  celsius: "°C",
  fahrenheit: "°F",
  bar: "bar",
  meter: "m",
  foot: "ft",
};

test("every schema unit renders magnitude and symbol", () => {
  for (const unit of SCHEMA_UNITS) {
    const expected = EXPECTED_SYMBOL[unit];
    // A schema unit with no expected symbol is a formatter gap, not a skip.
    expect(expected, `${unit} has no expected display symbol`).toBeDefined();
    expect(unitSymbol(unit), unit).toBe(expected);
    expect(fmtMeasurement({ value: 12, unit }), unit).toBe(`12 ${expected}`);
    expect(fmtMeasurement({ min: 12, max: 14, unit }), unit).toBe(
      `12–14 ${expected}`,
    );
  }
});

// The file keeps the unit its source stated, so `milliliter` renders as itself.
test("milliliter renders as a volume, point and window alike", () => {
  expect(fmtMeasurement({ value: 320, unit: "milliliter" })).toBe("320 mL");
  expect(fmtMeasurement({ min: 300, max: 320, unit: "milliliter" })).toBe(
    "300–320 mL",
  );
  expect(unitSymbol("milliliter")).toBe("mL");
});
