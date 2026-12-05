/** One entry of `registries/gear.json` (Vocabularies § Gear registry). */
export interface GearRegistryEntry {
  id: string;
  label: string;
  roles: string[];
  category?: string;
  brand?: string;
  model?: string;
  aliases?: string[];
  /** The labels the entry had before, newest first. */
  former_labels?: string[];
  /** Keyed by BCP-47 language tag: the name the maker publishes in that language, and the page that prints it. */
  names?: Record<string, { name: string; source: string }>;
}

/** `registries/gear.json`, shipped at `@coffeejson/core/registries/gear.json`. */
export interface GearRegistry {
  /** The date of the file's last change, `YYYY-MM-DD`. */
  version: string;
  gear: GearRegistryEntry[];
}

/** A Gear object that repeats what the registry supplies. `path` is a JSON Pointer. */
export interface GearRegistryIssue {
  path: string;
  message: string;
}

const SLOTS = [["brewer"], ["basket"], ["grind", "grinder"]] as const;

/**
 * The producer lint that needs the registry: `brand` or `model` beside a gear
 * `id` that is an id or alias in `registry`. An id the registry lacks is not
 * reported, because a document may name gear the registry does not carry yet.
 * Never an import gate.
 */
export function gearRegistryIssues(
  document: unknown,
  registry: GearRegistry,
): GearRegistryIssue[] {
  const known = new Set(
    registry.gear.flatMap((entry) => [entry.id, ...(entry.aliases ?? [])]),
  );
  const recipes = (document as { recipes?: unknown } | null)?.recipes;
  if (!Array.isArray(recipes)) return [];
  const issues: GearRegistryIssue[] = [];
  recipes.forEach((recipe, index) => {
    for (const slot of SLOTS) {
      let gear: unknown = recipe;
      for (const key of slot)
        gear =
          gear !== null && typeof gear === "object"
            ? (gear as Record<string, unknown>)[key]
            : undefined;
      if (gear === null || typeof gear !== "object") continue;
      const { id, brand, model } = gear as Record<string, unknown>;
      if (typeof id !== "string" || !known.has(id)) continue;
      if (brand !== undefined || model !== undefined)
        issues.push({
          path: `/recipes/${index}/${slot.join("/")}`,
          message: `brand and model belong to gear the registry lacks, and the registry supplies them for "${id}"`,
        });
    }
  });
  return issues;
}
