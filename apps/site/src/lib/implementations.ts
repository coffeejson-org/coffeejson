import registry from "../../../../registries/implementations.json";

/** Not a plain `sort()`: code-unit order puts an inner capital ahead of every lowercase letter. */
export const byName = <T extends { name: string }>(list: readonly T[]): T[] =>
  [...list].sort((a, b) => a.name.localeCompare(b.name, "en"));

/** The registry's implementations in the order a page lists them to a reader. */
export const listedImplementations = byName(registry.implementations);
