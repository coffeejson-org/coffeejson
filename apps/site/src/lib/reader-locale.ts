/**
 * The reader's languages in order, then English, the language this site is
 * written in: a document in neither shows its English before its original. In
 * the build there is no reader, and Node's own `navigator` names the machine's
 * language, so a prerendered page would change with who built it.
 */
export const readerLocales = (): string[] =>
  typeof window === "undefined"
    ? ["en"]
    : [...(window.navigator.languages ?? []), "en"];
