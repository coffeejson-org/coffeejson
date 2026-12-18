import type { Measurement } from "./types.js";
import { UNITS } from "./vocabularies.js";

/**
 * Tolerant readers: any JSON value in, a typed value or null out. `normalize`,
 * `scope` and `jsonld` all read documents `decodePayload` cast unchecked past
 * the version gate.
 */

export const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
export const str = (v: unknown): string | null =>
  typeof v === "string" ? v : null;
/**
 * Text shown to a person. One that is empty or whitespace alone reads as absent
 * (Versioning § Repairs), and any other keeps its spaces. Not for an `id` or a
 * reference, which are compared exactly.
 */
export const present = (v: unknown): string | null => {
  const text = str(v);
  return text !== null && /\S/.test(text) ? text : null;
};
export const num = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;
export const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
export const objItems = (v: unknown): Record<string, unknown>[] =>
  arr(v).filter(isObj);
export const strArr = (v: unknown): string[] =>
  arr(v).filter((x): x is string => typeof x === "string");
export const presentArr = (v: unknown): string[] =>
  strArr(v).filter((x) => present(x) !== null);

/**
 * A date-only member, `YYYY-MM-DD` naming a day the Gregorian calendar has. A
 * string outside that states no day, so a consumer that showed it would be
 * asserting one.
 */
export const calendarDay = (v: unknown): string | null => {
  const s = str(v);
  if (s === null || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [y, m, d] = s.split("-").map(Number) as [number, number, number];
  // `setUTCFullYear`, not `Date.UTC`, which reads a two-digit year as 19xx.
  const t = new Date(0);
  t.setUTCFullYear(y, m - 1, d);
  return t.getUTCFullYear() === y &&
    t.getUTCMonth() === m - 1 &&
    t.getUTCDate() === d
    ? s
    : null;
};

/** A party's display name; whitespace-only counts as absent. */
export const partyName = (v: unknown): string | null => {
  if (!isObj(v)) return null;
  const name = str(v["name"])?.trim();
  return name ? name : null;
};

const KNOWN_UNITS: ReadonlySet<string> = new Set(UNITS);

// A recognized unit plus at least one magnitude; missing either, it states
// nothing. A unit outside the vocabulary MUST be treated as absent, never guessed.
// Beside a `value` the bounds are dropped here, not left to each caller: kept,
// a view showed a window that the formatters and the export did not, and a
// bound at 0 hid a value the author wrote (Versioning § Repairs).
export const measurement = (v: unknown): Measurement | null => {
  if (!isObj(v)) return null;
  const unit = str(v["unit"]);
  if (unit === null || !KNOWN_UNITS.has(unit)) return null;
  const value = num(v["value"]);
  if (value !== null) return { value, unit };
  const min = num(v["min"]);
  const max = num(v["max"]);
  if (min === null && max === null) return null;
  return {
    ...(min !== null ? { min } : {}),
    ...(max !== null ? { max } : {}),
    unit,
  };
};

/**
 * A mass, a quantity of brew water or a pressure. One whose `value`, or with
 * no `value` its `min` or `max`, is 0 or below states nothing, so the whole
 * quantity reads as absent (Recipe § Water quantity). The readers and the
 * falling-target warning share this reader: apart, one target of 0 would be
 * absent in a view and too low in a warning. Not for a temperature or an
 * altitude, which can be 0 or below.
 */
export const positiveMeasurement = (v: unknown): Measurement | null => {
  const read = measurement(v);
  return read !== null &&
    [read.value, read.min, read.max].every((n) => n === undefined || n > 0)
    ? read
    : null;
};

/**
 * Whether a recipe is read on the yield basis (Vocabularies § `basis`). An
 * unrecognized `basis` is derived from the quantities present, water and ratio
 * first, because a water-basis recipe may state a yield too.
 */
export const onYieldBasis = (recipe: Record<string, unknown>): boolean => {
  const basis = str(recipe["basis"]);
  if (basis === null || basis === "water") return false;
  return (
    basis === "yield" ||
    (measurement(recipe["water"]) === null &&
      num(recipe["ratio"]) === null &&
      measurement(recipe["yield"]) !== null)
  );
};
