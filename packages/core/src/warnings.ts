import { arr, isObj, num, positiveMeasurement, str } from "./json.js";
import { convertWaterValue } from "./units.js";

/** Something a valid document states that a reader will not take as meant. `path` is a JSON Pointer. */
export interface DocumentWarning {
  path: string;
  message: string;
}

/**
 * What the specification has a validator warn of and no schema can state:
 * `method: "espresso"` without `basis: "yield"`, a step's `to_water` below an
 * earlier one, a `finish_s` outside its `finish_window_s`, a window whose
 * `min` is above its `max`, an `id` that two elements of one collection share,
 * a `bean_ref` or `recipe_ref` that matches no `id`, and a localization whose
 * `steps` are not as many as the recipe's. Never an import gate.
 */
export function documentWarnings(document: unknown): DocumentWarning[] {
  const warnings: DocumentWarning[] = [];
  if (!isObj(document)) return warnings;
  arr(document["recipes"]).forEach((recipe, i) => {
    if (!isObj(recipe)) return;
    const warn = (path: string, message: string) =>
      warnings.push({ path: `/recipes/${i}/${path}`, message });

    // Read as text, as the readers do: a `basis` of another type is no basis.
    const basis = str(recipe["basis"]);
    if (recipe["method"] === "espresso" && basis !== "yield")
      warn(
        "method",
        `"espresso" without basis "yield": ${
          basis === null || basis === "water"
            ? "a consumer reads a water-basis recipe, and its ratio as water to coffee"
            : `a consumer does not know basis ${JSON.stringify(basis)} and derives it from the quantities`
        }; set "basis" to "yield", give the drink's mass as "yield", and remove any "water" and "ratio"`,
      );

    const finish = num(recipe["finish_s"]);
    const window = isObj(recipe["finish_window_s"])
      ? recipe["finish_window_s"]
      : {};
    const [min, max] = [num(window["min"]), num(window["max"])];
    const inverted = min !== null && max !== null && min > max;
    if (
      finish !== null &&
      !inverted &&
      ((min !== null && finish < min) || (max !== null && finish > max))
    )
      warn(
        "finish_s",
        `${finish} lies outside finish_window_s, ${
          min === null
            ? `at most ${max}`
            : max === null
              ? `at least ${min}`
              : `${min} to ${max}`
        }; one of the two was probably edited without the other`,
      );

    fallingTargets(recipe["steps"], warn);

    const stepCount = arr(recipe["steps"]).length;
    const localizations = isObj(recipe["localizations"])
      ? recipe["localizations"]
      : {};
    for (const [tag, wording] of Object.entries(localizations)) {
      const worded = isObj(wording) ? arr(wording["steps"]).length : 0;
      // An empty list words no step, so a reader has nothing to drop.
      if (worded > 0 && worded !== stepCount)
        warn(
          `localizations/${pointerToken(tag)}/steps`,
          `${worded} for a recipe of ${stepCount} steps; step wording is matched by position, so a reader ignores all of it`,
        );
    }
  });
  for (const [path, window] of windows(document)) {
    const [min, max] = [num(window["min"]), num(window["max"])];
    if (min !== null && max !== null && min > max)
      warnings.push({
        path,
        message: `min ${min} is above max ${max}, so the window is empty`,
      });
  }
  warnings.push(...links(document));
  return warnings;
}

// RFC 6901: a locale tag is a key, and a key may hold either character.
const pointerToken = (key: string): string =>
  key.replace(/~/g, "~0").replace(/\//g, "~1");

const COLLECTIONS = ["beans", "recipes", "tastings"] as const;
// The collection each reference names an `id` in.
const REFERENCES = [
  ["recipes", "bean_ref", "beans"],
  ["tastings", "recipe_ref", "recipes"],
  ["tastings", "bean_ref", "beans"],
] as const;

// Envelope § Association: an id is unique in its collection, and a reader
// leaves a reference to a shared or a missing one unresolved. A reference to a
// shared id is not reported again: the ids are the fault.
function links(document: Record<string, unknown>): DocumentWarning[] {
  const warnings: DocumentWarning[] = [];
  const ids = new Map<string, Map<string, number[]>>();
  for (const collection of COLLECTIONS) {
    const places = new Map<string, number[]>();
    arr(document[collection]).forEach((element, i) => {
      const id = isObj(element) ? str(element["id"]) : null;
      if (id !== null) places.set(id, [...(places.get(id) ?? []), i]);
    });
    ids.set(collection, places);
    for (const [id, at] of places)
      if (at.length > 1)
        for (const i of at)
          warnings.push({
            path: `/${collection}/${i}/id`,
            message: `${JSON.stringify(id)} is on ${at.length} ${collection}; an id is unique in its collection, and a reader leaves every reference to a shared one unresolved`,
          });
  }
  for (const [collection, key, target] of REFERENCES)
    arr(document[collection]).forEach((element, i) => {
      const ref = isObj(element) ? str(element[key]) : null;
      if (ref !== null && !ids.get(target)?.has(ref))
        warnings.push({
          path: `/${collection}/${i}/${key}`,
          message: `${JSON.stringify(ref)} matches no id in ${target}, so a reader leaves this unlinked`,
        });
    });
  return warnings;
}

const RECIPE_WINDOWS = [
  "coffee",
  "water",
  "yield",
  "water_temp",
  "pressure",
  "finish_window_s",
] as const;

// Every member the format lets take a `min` and a `max`. Named and not searched
// for, because the same two keys under `ext` are a vendor's own.
function* windows(
  document: Record<string, unknown>,
): Generator<[path: string, window: Record<string, unknown>]> {
  const at = function* (
    owner: unknown,
    path: string,
    keys: readonly string[],
  ): Generator<[string, Record<string, unknown>]> {
    if (!isObj(owner)) return;
    for (const key of keys) {
      const window = owner[key];
      if (isObj(window)) yield [`${path}/${key}`, window];
    }
  };
  for (const [i, r] of arr(document["recipes"]).entries()) {
    const path = `/recipes/${i}`;
    yield* at(r, path, RECIPE_WINDOWS);
    if (!isObj(r)) continue;
    for (const [j, a] of arr(r["additions"]).entries())
      yield* at(a, `${path}/additions/${j}`, ["amount", "temperature"]);
    for (const [j, s] of arr(r["steps"]).entries())
      yield* at(s, `${path}/steps/${j}`, ["to_water"]);
  }
  for (const [i, b] of arr(document["beans"]).entries()) {
    yield* at(b, `/beans/${i}`, ["rest_days"]);
    if (!isObj(b) || !isObj(b["origin"])) continue;
    for (const [j, item] of arr(b["origin"]["items"]).entries())
      yield* at(item, `/beans/${i}/origin/items/${j}`, ["altitude"]);
  }
  for (const [i, t] of arr(document["tastings"]).entries())
    if (isObj(t))
      yield* at(t["measured"], `/tastings/${i}/measured`, ["yield"]);
}

// Mass and volume on one scale: for brew water the format counts 1 mL as 1 g.
function fallingTargets(
  steps: unknown,
  warn: (path: string, message: string) => void,
): void {
  let highest: { grams: number; shown: string } | null = null;
  arr(steps).forEach((step, j) => {
    // The target a reader takes, so one at or below 0 is no target here either.
    const target = isObj(step) ? positiveMeasurement(step["to_water"]) : null;
    if (target === null) return;
    const read = (n: number | undefined): number | null =>
      n === undefined ? null : convertWaterValue(n, target.unit, "gram");
    const low = read(target.value ?? target.min);
    const high = read(target.value ?? target.max);
    if (low === null || high === null) return;
    const unit = target.unit === "milliliter" ? target.unit : "gram";
    const shown = (n: number) => `${Math.round(n * 10) / 10} ${unit}`;
    if (highest !== null && high < highest.grams - 1e-6)
      warn(
        `steps/${j}/to_water`,
        `${shown(high)} is lower than an earlier target, ${highest.shown}; a target counts all the water so far, so add up a source's per-pour amounts`,
      );
    if (highest === null || low > highest.grams)
      highest = { grams: low, shown: shown(low) };
  });
}
