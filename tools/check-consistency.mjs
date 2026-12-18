#!/usr/bin/env node
// Cross-member facts the schema cannot state, checked against the documents.
//
// JSON Schema validates each member against its own rules. It cannot compare
// two siblings, so a document can satisfy every rule and still say something
// that cannot be true. Four checks cover them.
//
//   1. `ratio` against `coffee` and `water`. Recipe § Ratio makes the
//      measurements authoritative and the ratio a convenience, so a document
//      whose ratio disagrees is CONFORMANT — `fixtures/valid/recipe-ratio-
//      disagrees-with-water.json` exists to say so. What is not conformant is
//      a document WE authored disagreeing with itself, which is a
//      transcription bug that still validates. Hence the exemption list.
//
//   2. `min` against `max` on any window. Folding the window into the object
//      is what stops a range splitting its unit across two ends; it never
//      ordered them. `{min: 30, max: 15, unit: "gram"}` validates, and so does
//      `rest_days: {min: 30, max: 14}`, which carries no unit at all.
//
//   3. Each step's `to_water` against the recipe's `water`. Recipe § Cumulative
//      water makes both halves a SHOULD, since water can arrive outside the
//      pours, so a miss is a warning and never a failure.
//
//   4. What `documentWarnings` in `@coffeejson/core` reports, which is also what
//      `coffeejson validate` prints: the rules that say a validator SHOULD warn.
//
// Neither of the first two is a value the forward-compatibility contract asks anyone to
// tolerate — that contract covers members and vocabulary values a consumer
// does not recognize, not arithmetic that cannot hold.

import { documentWarnings } from "../packages/core/dist/index.js";

/** Exact, per the schema's own `ounce` description. */
const GRAMS_PER_OUNCE = 28.349523125;

/**
 * How far a stated ratio may sit from the measured one.
 *
 * Measured, not guessed: across the 38 ratio comparisons in `fixtures/valid`
 * and `recipes/`, real publisher rounding never exceeds 1.08% (Equator's
 * Origami states 17 for 16.818). The deliberate-disagreement fixture sits at
 * 11.33%. 5% is an order of magnitude above the rounding and less than half
 * the disagreement, so it separates them without resting on either.
 */
const RATIO_TOLERANCE = 0.05;

/** Documents whose self-contradiction is the point. Never grows without a reason beside it. */
const EXEMPT = new Map([
  [
    "fixtures/valid/recipe-ratio-disagrees-with-water.json",
    "the disagreeing ratio is what it documents",
  ],
]);

/** Grams, or null when the quantity is not a mass this tool can compare. */
function grams(measure, key) {
  const n = measure?.[key];
  if (typeof n !== "number") return null;
  if (measure.unit === "gram") return n;
  if (measure.unit === "ounce") return n * GRAMS_PER_OUNCE;
  return null;
}

/** Grams of brew water. Recipe § Water quantity: 1 mL counts as 1 g, for brew water alone. */
function waterGrams(measure, key) {
  const n = measure?.[key];
  return typeof n === "number" && measure.unit === "milliliter"
    ? n
    : grams(measure, key);
}

/** The low and high end of a quantity of brew water, in grams. Null when it states neither. */
function span(measure) {
  const value = waterGrams(measure, "value");
  const low = value ?? waterGrams(measure, "min");
  const high = value ?? waterGrams(measure, "max");
  return typeof low === "number" && typeof high === "number"
    ? [low, high]
    : null;
}

/** Every object carrying a `min`/`max` window, with the path that found it. Unit-bearing or not. */
function* windows(node, path) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const [i, v] of node.entries()) yield* windows(v, `${path}[${i}]`);
    return;
  }
  if ("min" in node || "max" in node) yield [path || "(root)", node];
  for (const [k, v] of Object.entries(node))
    yield* windows(v, path ? `${path}.${k}` : k);
}

/** Findings for one parsed document. `label` names the file; `error` is null when clean. */
export function consistencyFindings(file, doc) {
  const findings = [];
  const add = (label, error) => findings.push({ label, error: error ?? null });
  const warn = (label, error) =>
    findings.push({ label, error, level: "warning" });
  const exemption = EXEMPT.get(file);

  for (const [path, w] of windows(doc, "")) {
    if (
      typeof w.min === "number" &&
      typeof w.max === "number" &&
      w.min > w.max
    ) {
      add(
        `${file} ${path}`,
        `min ${w.min} is above max ${w.max} — an empty window. Folding the range into the ` +
          `object fixes its unit; it does not order the ends, and nothing else will.`,
      );
    }
  }

  for (const [i, r] of (doc?.recipes ?? []).entries()) {
    const { ratio, coffee, water } = r ?? {};
    if (typeof ratio !== "number" || !coffee || !water) continue;
    // Recipe § Ratio: a coupled window carries ONE ratio that holds at both ends, and
    // `ratio` is the only field that says so — so both ends are checkable, not neither.
    for (const end of ["value", "min", "max"]) {
      const c = grams(coffee, end);
      const w = waterGrams(water, end);
      if (c === null || w === null || c <= 0) continue;
      const measured = w / c;
      if (Math.abs(measured - ratio) / measured <= RATIO_TOLERANCE) continue;
      if (exemption) {
        add(`${file} recipes[${i}].ratio (exempt: ${exemption})`, null);
        continue;
      }
      const where = end === "value" ? "" : ` at the window's ${end}`;
      add(
        `${file} recipes[${i}].ratio`,
        `${ratio} contradicts the measurements${where} (${w.toFixed(1)} / ${c.toFixed(1)} = ` +
          `${measured.toFixed(2)} g/g). The specification makes the measurements authoritative, ` +
          `so this states a number no consumer shows.`,
      );
    }
  }

  for (const { path, message } of documentWarnings(doc))
    warn(`${file} ${path}`, message);

  for (const [i, r] of (doc?.recipes ?? []).entries()) {
    const steps = Array.isArray(r?.steps) ? r.steps : [];
    const pours = steps
      .map((s, j) => [j, s?.to_water])
      .filter(([, m]) => m && typeof m === "object");
    if (!r?.water || pours.length === 0) continue;
    const unit = r.water.unit === "milliliter" ? "milliliter" : "gram";
    const water = span(r.water);
    const reads = pours.map(([j, m]) => [j, span(m)]);
    if (!water || reads.some(([, s]) => s === null)) continue;
    const [, waterHigh] = water;
    const fmt = (n) => `${Math.round(n * 10) / 10} ${unit}`;
    const over = reads.filter(([, [low]]) => low > waterHigh + 1e-6);
    for (const [j, [low]] of over)
      warn(
        `${file} recipes[${i}].steps[${j}].to_water`,
        `${fmt(low)} is above the recipe's water, ${fmt(waterHigh)}. Recipe § Cumulative water: no step SHOULD pour past it.`,
      );
    const [, [, lastHigh]] = reads.at(-1);
    if (lastHigh < water[0] - 1e-6)
      warn(
        `${file} recipes[${i}] step water`,
        `the last pour ends at ${fmt(lastHigh)}, short of the recipe's water, ${fmt(water[0])}. Recipe § Cumulative water: it SHOULD reach it, unless water arrives outside the pours or the recipe stops at its bloom.`,
      );
  }

  if (!findings.length) add(file, null);
  return findings;
}
