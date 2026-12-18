import { arr, isObj, present, presentArr, str } from "./json.js";

/** A BCP-47 tag, or a reader's tags in order of preference, as `navigator.languages` gives them. */
export type ReaderLocale = string | readonly string[];

/** The tag, then each shorter one a lookup tries (RFC 4647 § 3.4): `zh-Hant-TW`, `zh-Hant`, `zh`. */
function* narrowing(tag: string): Generator<string> {
  let parts = tag.toLowerCase().split("-");
  while (parts.length > 0 && parts[0] !== "") {
    yield parts.join("-");
    parts = parts.slice(0, -1);
    // A single character only opens an extension, so it never ends a tag.
    if (parts[parts.length - 1]?.length === 1) parts = parts.slice(0, -1);
  }
}

/** The type is no gate for a JavaScript caller, so anything else reads as no tag. */
function tagsOf(locale: unknown): readonly string[] {
  const tags: unknown[] = Array.isArray(locale) ? locale : [locale];
  return tags.every((tag) => typeof tag === "string") ? tags : [];
}

/**
 * The localization to show, or null for the text as written. The entity's own
 * `lang` is weighed at each step, because a reader of Japanese and English who
 * opens a Japanese document wants the original and not its translation.
 */
function pick(
  entity: Record<string, unknown>,
  locale: ReaderLocale,
): [tag: string, wording: Record<string, unknown>] | null {
  const localizations = entity["localizations"];
  if (!isObj(localizations)) return null;
  const own = str(entity["lang"])?.toLowerCase();
  for (const wanted of tagsOf(locale))
    for (const tag of narrowing(wanted)) {
      if (own === tag || own?.startsWith(`${tag}-`)) return null;
      const key = Object.keys(localizations).find(
        (k) => k.toLowerCase() === tag,
      );
      if (key === undefined) continue;
      const wording = localizations[key];
      return isObj(wording) ? [key, wording] : null;
    }
  return null;
}

/**
 * A raw recipe or bean with its human text in the reader's language, for a view
 * and never for a re-share: the copy no longer holds the publisher's base text.
 * Wording alone moves, so a quantity inside a localization is ignored (Recipe
 * § Localizations). `lang` becomes the localization's tag where that gave the
 * title or the name.
 */
export function localized(
  entity: Record<string, unknown>,
  locale: ReaderLocale | undefined,
): Record<string, unknown> {
  const found = locale === undefined ? null : pick(entity, locale);
  if (found === null) return entity;
  const [tag, wording] = found;
  const out = { ...entity };
  for (const key of ["title", "name", "description", "notes"]) {
    const text = present(wording[key]);
    if (text === null) continue;
    out[key] = text;
    if (key === "title" || key === "name") out["lang"] = tag;
  }
  // Replaced whole, because a descriptor list is rewritten and not mapped.
  const notes = presentArr(wording["roaster_notes"]);
  if (notes.length > 0) out["roaster_notes"] = notes;
  // By position, and only at equal length: a shifted instruction names the
  // wrong pour.
  const steps = arr(entity["steps"]);
  const worded = arr(wording["steps"]);
  if (worded.length > 0 && worded.length === steps.length)
    out["steps"] = steps.map((step, i) => {
      const w = worded[i];
      if (!isObj(step) || !isObj(w)) return step;
      const instruction = present(w["instruction"]);
      const label = present(w["label"]);
      return {
        ...step,
        ...(instruction === null ? {} : { instruction }),
        ...(label === null ? {} : { label }),
      };
    });
  return out;
}
