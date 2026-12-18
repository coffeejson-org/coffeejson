import { isObj, num, positiveMeasurement } from "./json.js";
import { localized, type ReaderLocale } from "./localize.js";

type Entity = Record<string, unknown>;

// Copies, because the caller's document is never changed: `documentWarnings`
// and a re-share read it after a view has.
const without = (entity: Entity, key: string): Entity =>
  Object.fromEntries(Object.entries(entity).filter(([k]) => k !== key));

const withMember = (entity: Entity, key: string, value: unknown): Entity =>
  entity[key] === value ? entity : { ...entity, [key]: value };

// The array itself where no element changed, so a document with nothing to
// repair is not copied.
const each = (items: unknown, repair: (item: Entity) => Entity): unknown => {
  if (!Array.isArray(items)) return items;
  const repaired = items.map((item) => (isObj(item) ? repair(item) : item));
  return repaired.some((item, i) => item !== items[i]) ? repaired : items;
};

// Recipe § Water quantity: a mass, a quantity of brew water or a pressure at
// or below 0 states nothing. The member goes, and what holds it stays.
const positive = (entity: Entity, ...keys: string[]): Entity =>
  keys.reduce(
    (read, key) =>
      read[key] !== undefined && positiveMeasurement(read[key]) === null
        ? without(read, key)
        : read,
    entity,
  );

// Recipe § Grind object: a number in `setting` reads as its text.
const settingAsText = (grind: unknown): unknown => {
  const setting = isObj(grind) ? num(grind["setting"]) : null;
  return isObj(grind) && setting !== null
    ? { ...grind, setting: String(setting) }
    : grind;
};

function repairedRecipe(recipe: Entity): Entity {
  let read = positive(recipe, "coffee", "water", "yield", "pressure");
  read = withMember(
    read,
    "steps",
    each(read["steps"], (step) => positive(step, "to_water")),
  );
  read = withMember(
    read,
    "additions",
    each(read["additions"], (addition) => positive(addition, "amount")),
  );
  return withMember(read, "grind", settingAsText(read["grind"]));
}

/**
 * A raw recipe as a reader takes it: its human text in the reader's
 * language, then every repair the specification names for a document that
 * breaks a producer rule. `normalize` and the JSON-LD export both start here,
 * so a repair is made once and neither can read what the other does not.
 *
 * For reading only. `documentWarnings` reports the slip and `scopeToRecipe`
 * re-shares the document as written, so both keep the raw one. Nothing is
 * changed in place, and an entity with nothing to repair comes back as the
 * same object.
 */
export function recipeAsRead(
  recipe: Record<string, unknown>,
  locale: ReaderLocale | undefined,
): Record<string, unknown> {
  return repairedRecipe(localized(recipe, locale));
}
