/**
 * The association rule, shared by `recipe.bean_ref`, `tasting.bean_ref`,
 * `tasting.recipe_ref` and `scope.ts`, over one collection. A reference present
 * → the member whose `id` matches, unresolved leaving the referrer unlinked
 * rather than erroring. A reference absent → EVERY member, because co-location
 * links only a single bean and narrowing a multi-bean document to one would
 * invent a link the source never stated.
 */
export interface Association<T> {
  all(ref: string | null): T[];
  /**
   * The one member a referrer is about — null unless there is exactly one,
   * since naming one of three candidates invents the link the rule declines.
   */
  one(ref: string | null): T | null;
}

/** Made once per collection and asked once per referrer: the ids are read on the first reference, and never again. */
export function associate<T>(
  members: readonly T[],
  idOf: (member: T) => string | null,
): Association<T> {
  // Ids are unique within a collection; a document breaking that is malformed,
  // and every reference to the shared id is unresolved rather than a guess at
  // which member was meant. Such an id holds no member here.
  let byId: Map<string, T[]> | undefined;
  const index = (): Map<string, T[]> => {
    const ids = new Map<string, T[]>();
    for (const member of members) {
      const id = idOf(member);
      if (id !== null) ids.set(id, ids.has(id) ? [] : [member]);
    }
    return ids;
  };
  const named = (ref: string): readonly T[] => {
    byId ??= index();
    return byId.get(ref) ?? [];
  };
  return {
    all: (ref) => [...(ref === null ? members : named(ref))],
    one: (ref) => {
      const hits = ref === null ? members : named(ref);
      return hits.length === 1 ? hits[0]! : null;
    },
  };
}
