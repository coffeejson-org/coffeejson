import { type Association, associate } from "./association.js";
import { gearLabel, magnitude } from "./format.js";
import {
  calendarDay,
  isObj,
  measurement,
  num,
  objItems,
  onYieldBasis,
  partyName,
  positiveMeasurement,
  present,
  presentArr,
  str,
  strArr,
} from "./json.js";
import { localized, type ReaderLocale } from "./localize.js";
import { recipeAsRead } from "./repair.js";
import type { Measurement } from "./types.js";
import { convertMassValue, convertWaterValue, mapMagnitudes } from "./units.js";

export interface NormalizedStep {
  kind: string | null;
  atS: number | null;
  toWater: Measurement | null;
  /**
   * The per-pour increment, cumulative `to_water` against the last cumulative
   * seen, so a non-pour step does not break the chain and the first targeted step
   * fills from 0. Null when the delta is not strictly positive. Unrounded.
   */
  pourDelta: Measurement | null;
  text: string;
}
export interface NormalizedGrind {
  grinderLabel: string;
  setting: string | null;
  micronsApprox: number | null;
  /** Qualitative coarseness, as authored. An unrecognized token is carried for
   *  `vocabularyLabel` to drop, as with every closed set. */
  size: string | null;
}
/** A credited party. `role` is an open registry, so an unrecognized one is
 *  carried for display beside the name rather than dropped with the party.
 *  `url` is carried as authored and goes through `safeUrl` where it becomes an
 *  `href`, like every other link. */
export interface NormalizedParty {
  name: string;
  role: string | null;
  url: string | null;
  type: string | null;
}
export interface NormalizedOriginItem {
  name: string | null;
  country: string | null;
  region: string | null;
  /** Everyone credited with growing this component, in the source's order — a
   *  farmer and their farm, a cooperative and its washing station. */
  producers: NormalizedParty[];
  altitude: Measurement | null;
  /** This component's own varieties, for a blend whose components differ. */
  varietals: string[];
  /** A set, as on the wire, because a coffee often states more than one. Empty
   *  when the source names none. */
  process: string[];
  harvestTime: string | null;
  percentage: number | null;
}
export interface NormalizedBean {
  id: string | null;
  name: string | null;
  roaster: NormalizedParty | null;
  url: string | null;
  originItems: NormalizedOriginItem[];
  /** A set, like an origin item's — see `NormalizedOriginItem.process`. */
  process: string[];
  dryingMethod: string | null;
  varietals: string[];
  roastLevel: string | null;
  roastAgtron: number | null;
  roastDate: string | null;
  roasterNotes: string[];
  description: string | null;
}
export interface NormalizedAddition {
  kind: "ice" | "other";
  /** As authored. The registry is open, so an unrecognized one is carried for
   *  display. Null only when the document states none. */
  type: string | null;
  amount: Measurement | null;
  temperature: Measurement | null;
  note: string | null;
}
/** The brew filter as stated. The material is what the wire carries, and the label names the product. */
export interface NormalizedFilter {
  material: string;
  label: string | null;
}
/** The whole brew's time as a window, in seconds from brew start. At least one
 *  bound is stated. */
export interface NormalizedFinishWindow {
  min: number | null;
  max: number | null;
}
export interface NormalizedRecipe {
  /** Document-scoped identifier, so this recipe can be named from outside the
   *  document — what a tasting's `recipe_ref` resolves against. */
  id: string | null;
  /** Null where the document states no title, or one that is empty or blank:
   *  show `recipeFallback` from the labels, or a placeholder of your own. */
  title: string | null;
  method: string | null;
  isEspresso: boolean;
  brewerLabel: string;
  coffee: Measurement | null;
  water: Measurement | null;
  yield: Measurement | null;
  ratio: number | null;
  /** Whether `ratio` comes from a window's midpoint, so a surface that shows it
   *  must mark it. False for a ratio the author stated. */
  ratioDerived: boolean;
  waterTemp: Measurement | null;
  grind: NormalizedGrind | null;
  pressure: Measurement | null;
  preinfusionS: number | null;
  basketLabel: string;
  filter: NormalizedFilter | null;
  steps: NormalizedStep[];
  finishS: number | null;
  /** The window the source prints for the whole brew's time. A surface that needs
   *  one time uses `finishS`, or derives one from this and says so. */
  finishWindowS: NormalizedFinishWindow | null;
  recommended: boolean;
  bean: NormalizedBean | null;
  notes: string | null;
  additions: NormalizedAddition[];
  /** Who published this recipe, and where it came from — what a page crediting a
   *  transcription needs, and what a JSON-LD exporter reads. */
  author: NormalizedParty | null;
  basedOn: string | null;
  description: string | null;
  /** BCP-47 tag for this recipe's human text: the document's `lang`, or the tag
   *  of the localization a `locale` picked, where that gave the title. */
  lang: string | null;
  /** `YYYY-MM-DD`, and absent when the string names no day the calendar has. */
  datePublished: string | null;
}
export interface NormalizedGenerator {
  name: string;
  version: string | null;
  url: string | null;
}
/** How the cup was perceived. Both axes run -1 to 1 with 0 "about right", and
 *  that scale belongs to these two dimensions rather than to the object. */
export interface NormalizedPerceived {
  extraction: number | null;
  strength: number | null;
}
/** What an instrument read. Kept apart from the impression so no renderer can
 *  present one as the other — the distinction the entity exists to mark. */
export interface NormalizedMeasured {
  /** Total dissolved solids, percent by mass. */
  tds: number | null;
  /** The beverage mass actually weighed out of this brew, as authored. */
  yield: Measurement | null;
}
export interface NormalizedTasting {
  id: string | null;
  rating: number | null;
  perceived: NormalizedPerceived | null;
  descriptors: string[];
  note: string | null;
  lang: string | null;
  measured: NormalizedMeasured | null;
  /** Extraction yield for this cup, as a percentage — derived, never carried on
   *  the wire. Null unless all three inputs are usable; see `extractionYieldOf`. */
  extractionYield: number | null;
  /** The recipe this cup was brewed from, resolved by an exact `recipe_ref`
   *  match. Null when the reference names nothing, and null when there is no
   *  reference: co-location associates a coffee, never a recipe. */
  recipe: NormalizedRecipe | null;
  /** The coffee that was brewed, by the tasting's OWN reference first and by
   *  co-location on a single bean otherwise — so a cup brewed with a different
   *  bag than the recipe calls for reports the bag it was actually brewed with. */
  bean: NormalizedBean | null;
}
export interface NormalizedDoc {
  beans: NormalizedBean[];
  recipes: NormalizedRecipe[];
  tastings: NormalizedTasting[];
  /** A document-level fact, so it is projected here and never onto a recipe. */
  generator: NormalizedGenerator | null;
}

// An entry naming nobody credits nobody, so it is dropped. The role is carried
// whatever it says, because the spec makes showing an unrecognized one a MUST.
const parties = (v: unknown): NormalizedParty[] => {
  const out: NormalizedParty[] = [];
  for (const p of objItems(v)) {
    const name = partyName(p);
    if (name !== null)
      out.push({
        name,
        role: present(p["role"]),
        url: str(p["url"]),
        type: str(p["type"]),
      });
  }
  return out;
};

// A filter without a material is not a filter — the material is what changes the
// cup — so a hollow object reads as absent rather than as an empty row.
const filterOf = (v: unknown): NormalizedFilter | null => {
  if (!isObj(v)) return null;
  const material = str(v["material"]);
  return material ? { material, label: present(v["label"]) } : null;
};

// A window scales bound by bound and stays a window. A measurement with no
// magnitude states nothing, so it scales to null.
const scaleMagnitudes = (m: Measurement, by: number): Measurement | null =>
  m.value === undefined && m.min === undefined && m.max === undefined
    ? null
    : mapMagnitudes(m, (n) => n * by, m.unit);

// `ratio` is water ÷ coffee BY MASS, so both operands come to grams before they
// divide. A unit with no mass conversion derives nothing: an unrecognized unit
// is treated as absent, and so is a dose or a yield by volume.
const grams = (m: Measurement | null): number | null => {
  const value = magnitude(m);
  return m === null || value === null
    ? null
    : convertMassValue(value, m.unit, "gram");
};

const waterGrams = (m: Measurement | null): number | null => {
  const value = magnitude(m);
  return m === null || value === null
    ? null
    : convertWaterValue(value, m.unit, "gram");
};

const additions = (v: unknown): NormalizedAddition[] =>
  objItems(v).map((a): NormalizedAddition => {
    const type = present(a["type"]);
    return {
      kind: type === "ice" ? "ice" : "other",
      type,
      amount: measurement(a["amount"]),
      temperature: measurement(a["temperature"]),
      note: present(a["note"]),
    };
  });

const finishWindowOf = (v: unknown): NormalizedFinishWindow | null => {
  if (!isObj(v)) return null;
  const min = num(v["min"]);
  const max = num(v["max"]);
  return min === null && max === null ? null : { min, max };
};

const isWindow = (m: Measurement | null): boolean =>
  m !== null && m.value === undefined;

const normalizeStepBase = (
  v: Record<string, unknown>,
): Omit<NormalizedStep, "pourDelta"> => ({
  kind: str(v["kind"]),
  atS: num(v["at_s"]),
  toWater: measurement(v["to_water"]),
  text: present(v["label"]) ?? present(v["instruction"]) ?? "",
});

// pourDelta depends on the *sequence* of steps, where every other field is a pure
// function of one step object — hence a second, stateful pass.
function pourDeltaFor(
  toWater: Measurement | null,
  lastCumulative: Measurement | null,
): Measurement | null {
  if (toWater === null) return null;
  // With no prior cumulative, the first targeted step fills from an implicit 0.
  const prevMagnitude = magnitude(lastCumulative);
  const prevInCurrentUnit =
    lastCumulative === null
      ? 0
      : prevMagnitude === null
        ? null
        : convertWaterValue(prevMagnitude, lastCumulative.unit, toWater.unit);
  if (prevInCurrentUnit === null) return null;
  const current = magnitude(toWater);
  if (current === null) return null;
  const delta = current - prevInCurrentUnit;
  return delta > 0 ? { value: delta, unit: toWater.unit } : null;
}

function normalizeSteps(rawSteps: unknown): NormalizedStep[] {
  let lastCumulative: Measurement | null = null;
  return objItems(rawSteps).map((raw) => {
    const base = normalizeStepBase(raw);
    const pourDelta = pourDeltaFor(base.toWater, lastCumulative);
    // A step with usable to_water always updates the baseline — even when its
    // own delta came back null (a decrease, a zero fill, or an incomparable unit).
    if (base.toWater !== null) lastCumulative = base.toWater;
    return { ...base, pourDelta };
  });
}

function normalizeBean(v: Record<string, unknown>): NormalizedBean {
  const origin = isObj(v["origin"]) ? v["origin"] : null;
  return {
    id: str(v["id"]),
    name: present(v["name"]),
    roaster: parties([v["roaster"]])[0] ?? null,
    url: str(v["url"]),
    originItems: origin
      ? objItems(origin["items"]).map((it) => ({
          name: present(it["name"]),
          country: str(it["country"]),
          region: present(it["region"]),
          producers: parties(it["producers"]),
          altitude: measurement(it["altitude"]),
          varietals: presentArr(it["varietals"]),
          process: strArr(it["process"]),
          harvestTime: present(it["harvest_time"]),
          percentage: num(it["percentage"]),
        }))
      : [],
    process: strArr(v["process"]),
    dryingMethod: present(v["drying_method"]),
    varietals: presentArr(v["varietals"]),
    roastLevel: str(v["roast_level"]),
    roastAgtron: num(v["roast_agtron"]),
    roastDate: calendarDay(v["roast_date"]),
    roasterNotes: presentArr(v["roaster_notes"]),
    description: present(v["description"]),
  };
}

function normalizeRecipe(
  v: Record<string, unknown>,
  beans: Association<NormalizedBean>,
): NormalizedRecipe {
  const method = str(v["method"]);
  const coffee = measurement(v["coffee"]);
  const yield_ = measurement(v["yield"]);
  const isEspresso = onYieldBasis(v);
  // A yield-basis recipe carries neither `water` nor `ratio`. A document that
  // states one there breaks a producer rule, and the reader ignores it.
  const water = isEspresso ? null : measurement(v["water"]);
  const explicitRatio = isEspresso ? null : num(v["ratio"]);
  const doseGrams = grams(coffee);
  const dose = doseGrams !== null && doseGrams > 0 ? doseGrams : null;
  const yieldGrams = grams(yield_);
  const waterMass = waterGrams(water);
  // The measurements are authoritative and `ratio` is a convenience, so a stated
  // ratio stands only where `coffee` and `water` state none of their own.
  const rawRatio = isEspresso
    ? yieldGrams !== null && dose !== null
      ? yieldGrams / dose
      : null
    : ((waterMass !== null && dose !== null ? waterMass / dose : null) ??
      explicitRatio);
  // Drop non-finite or non-positive ratios rather than letting a renderer
  // display "1 : Infinity" verbatim.
  const ratio =
    rawRatio !== null && Number.isFinite(rawRatio) && rawRatio > 0
      ? rawRatio
      : null;
  // A stated ratio that couples two windows is the author's number, even where
  // the midpoints give the same one.
  const ratioDerived =
    ratio !== null &&
    ratio !== explicitRatio &&
    (isWindow(coffee) || isWindow(isEspresso ? yield_ : water));
  // A recipe states its water or the ratio it follows from, so each fixes the
  // other and "20 g at 1:15" renders with water. A windowed dose derives a
  // windowed water, because a midpoint would publish a number the author never
  // wrote.
  const waterFromRatio =
    !isEspresso &&
    water === null &&
    ratio !== null &&
    coffee !== null &&
    // A ratio is dimensionless, so the dose's own unit carries — but only a unit
    // the ratio is defined against, which is the one that converts to a mass.
    doseGrams !== null
      ? scaleMagnitudes(coffee, ratio)
      : null;
  const grind = isObj(v["grind"]) ? v["grind"] : null;
  const bean = beans.one(str(v["bean_ref"]));
  return {
    id: str(v["id"]),
    title: present(v["title"]),
    method,
    isEspresso,
    brewerLabel: gearLabel(v["brewer"]),
    coffee,
    water: water ?? waterFromRatio,
    yield: yield_,
    ratio,
    ratioDerived,
    waterTemp: measurement(v["water_temp"]),
    grind: grind
      ? {
          grinderLabel: gearLabel(grind["grinder"]),
          setting: present(grind["setting"]),
          micronsApprox: num(grind["microns_approx"]),
          size: str(grind["size"]),
        }
      : null,
    pressure: measurement(v["pressure"]),
    preinfusionS: num(v["preinfusion_s"]),
    basketLabel: gearLabel(v["basket"]),
    filter: filterOf(v["filter"]),
    steps: normalizeSteps(v["steps"]),
    finishS: num(v["finish_s"]),
    finishWindowS: finishWindowOf(v["finish_window_s"]),
    recommended: v["recommended"] === true,
    bean,
    notes: present(v["notes"]),
    additions: additions(v["additions"]),
    author: parties([v["author"]])[0] ?? null,
    basedOn: str(v["based_on"]),
    description: present(v["description"]),
    lang: str(v["lang"]),
    datePublished: calendarDay(v["date_published"]),
  };
}

// A `perceived` stating neither axis says nothing, so it is absent, not a row
// of nulls.
function perceivedOf(v: unknown): NormalizedPerceived | null {
  if (!isObj(v)) return null;
  const extraction = num(v["extraction"]);
  const strength = num(v["strength"]);
  return extraction === null && strength === null
    ? null
    : { extraction, strength };
}

function measuredOf(v: unknown): NormalizedMeasured | null {
  if (!isObj(v)) return null;
  const tds = num(v["tds"]);
  // A tasting has this one reader, so the weighed cup is read here and not in
  // the pass a recipe and a bean go through.
  const yield_ = positiveMeasurement(v["yield"]);
  return tds === null && yield_ === null ? null : { tds, yield: yield_ };
}

// (beverage mass × TDS %) ÷ dose, as a percentage. The format does not carry it —
// beside its inputs it would have two homes that can disagree. Beverage mass is
// the tasting's own `measured.yield`, and the recipe's target `yield` only where
// the document states none: a target in place of a reading that cannot be used
// gives a figure the cup did not have. Windows collapse to midpoints. Unrounded.
function extractionYieldOf(
  measured: NormalizedMeasured | null,
  statesWeighed: boolean,
  recipe: NormalizedRecipe | null,
): number | null {
  const tds = measured?.tds ?? null;
  if (tds === null || tds <= 0 || recipe === null) return null;
  const dose = recipe.coffee;
  const doseMagnitude = magnitude(dose);
  if (dose === null || doseMagnitude === null || doseMagnitude <= 0)
    return null;
  const beverage = statesWeighed ? (measured?.yield ?? null) : recipe.yield;
  const beverageMagnitude = magnitude(beverage);
  if (beverage === null || beverageMagnitude === null || beverageMagnitude <= 0)
    return null;
  const beverageInDoseUnit = convertMassValue(
    beverageMagnitude,
    beverage.unit,
    dose.unit,
  );
  if (beverageInDoseUnit === null) return null;
  const ey = (beverageInDoseUnit * tds) / doseMagnitude;
  return Number.isFinite(ey) && ey > 0 ? ey : null;
}

function normalizeTasting(
  v: Record<string, unknown>,
  recipes: Association<NormalizedRecipe>,
  beans: Association<NormalizedBean>,
): NormalizedTasting {
  // The two references resolve independently, and the tasting's own `bean_ref`
  // wins over the referenced recipe's, because brewing someone else's recipe with
  // your own bag is a case the format expresses, not a conflict. `recipe_ref` has
  // no co-location fall-back — that rule triggers on a single BEAN and links a
  // coffee.
  const recipeRef = str(v["recipe_ref"]);
  const recipe = recipeRef === null ? null : recipes.one(recipeRef);
  const measured = measuredOf(v["measured"]);
  const statesWeighed =
    isObj(v["measured"]) && v["measured"]["yield"] !== undefined;
  return {
    id: str(v["id"]),
    rating: num(v["rating"]),
    perceived: perceivedOf(v["perceived"]),
    descriptors: presentArr(v["descriptors"]),
    note: present(v["note"]),
    lang: str(v["lang"]),
    measured,
    extractionYield: extractionYieldOf(measured, statesWeighed, recipe),
    recipe,
    bean: beans.one(str(v["bean_ref"])),
  };
}

// THE crash-safety boundary, a total function — any JSON value in, well-typed
// view-model out. A fragment the format repairs is read as repaired (`repair.ts`),
// any other invalid one is dropped, and downstream code never re-checks. No
// version gate (that is the codec's) and no schema validation (rendering is
// tolerant).
/**
 * Any JSON value as a typed view. With `locale`, human text comes from the
 * `localizations` entry that matches the reader's language, by BCP-47 lookup,
 * and from the document's own text where none does. Quantities never change.
 * Gear names stay the registry's; `gearLabelsFor` gives those for a language.
 */
export function normalize(
  input: unknown,
  options?: { locale?: ReaderLocale | undefined },
): NormalizedDoc {
  if (!isObj(input))
    return { beans: [], recipes: [], tastings: [], generator: null };
  const locale = options?.locale;
  const beans = objItems(input["beans"]).map((b) =>
    normalizeBean(localized(b, locale)),
  );
  const beanOf = associate(beans, (b) => b.id);
  const recipes = objItems(input["recipes"]).map((r) =>
    normalizeRecipe(recipeAsRead(r, locale), beanOf),
  );
  const recipeOf = associate(recipes, (r) => r.id);
  const tastings = objItems(input["tastings"]).map((t) =>
    normalizeTasting(t, recipeOf, beanOf),
  );
  return {
    beans,
    recipes,
    tastings,
    generator: generatorOf(input["generator"]),
  };
}

// A generator naming no software states nothing, so it is absent.
function generatorOf(v: unknown): NormalizedGenerator | null {
  if (!isObj(v)) return null;
  const name = present(v["name"]);
  if (name === null) return null;
  return { name, version: present(v["version"]), url: str(v["url"]) };
}
