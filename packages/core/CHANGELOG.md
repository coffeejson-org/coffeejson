# Changelog

Changes to `@coffeejson/core`. Changes to the format itself are in the
[root changelog](https://github.com/coffeejson-org/coffeejson/blob/main/CHANGELOG.md).

## [1.5.0] — 2026-12-12

### Added

- The README states the license of the data the package ships: the gear
  registry and the JSON Schemas are CC0-1.0, and the code is Apache-2.0. The
  package carries the CC0 text as `LICENSE-CC0`.
- The README shows how to change a recipe and share it.

### Changed

- `encodePayload` throws a `TypeError` for a value with no `coffeejson`
  version, such as what `normalize` returns. It gave a payload that every
  reader refuses.

### Fixed

- `gearLabelsFor("ja")`, and every tag that narrows to `ja`, gives the maker's
  Japanese name for the gear entries whose registry `names` carry one, and the
  `label` for the rest. `GEAR_LABELS` has a block for each language the
  registry's `names` carry. It had only `en`.
- `normalize`, `scopeToRecipe`, `scopeToBean` and `documentJsonLd` take time in
  proportion to the document's size. Each reference searched the whole
  collection, so `normalize` took 5 seconds on 1,000 beans, 5,000 recipes and
  10,000 tastings, and now takes 5 milliseconds. What a reference resolves to is
  unchanged.
- `decodePayload` and `decodeScanned` turn a payload's Base64 into bytes about
  ten times faster.

## [1.4.0] — 2026-12-04

### Added

- `gearRegistryIssues(document, registry)` reports `brand` or `model` beside a
  gear `id` the registry carries, with the types
  `GearRegistry`, `GearRegistryEntry` and `GearRegistryIssue`.
- `@coffeejson/core/registries/gear.json` ships the gear registry, with its
  dated `version`.

### Changed

- `FORMAT_VERSION` is `"1.3"`. Format 1.3 adds the optional `.coffeejson`
  file extension, and moves the gear lookup out of the schemas.
- The shipped authoring schema lists no gear ids, and no longer rejects
  `brand` or `model` beside a registered id. `gearRegistryIssues` reports
  that instead.

## [1.3.0] — 2026-12-01

### Changed

- The shipped schema rejects a recipe `title` of whitespace alone, on a recipe
  and on a localization, following format 1.2's correction.
- `FORMAT_VERSION` is `"1.2"`.
- `normalize` reads an absent `basis` as `water`, and never takes the basis
  from `method`. A recipe that states only `coffee` and `yield` is no longer
  espresso. A yield-basis recipe states `basis: "yield"`.
- `gearLabel` and the shipped authoring schema follow the format 1.2 gear
  registry: its new entries and aliases, its six renamed ids, and its removal
  of `toddy` and `wafo-basket`.

### Fixed

- `normalize` returns `null` for a measurement in a unit outside the Units
  vocabulary, as for one with no magnitude.
- A share-link payload with ASCII whitespace or extra `=` padding decodes.
  It was `malformed_base64`.

## [1.2.0] — 2026-10-13

### Added

- **`<coffee-json>`, a framework-free element**, at `@coffeejson/core/element`.
  It renders a document's beans and recipes as cards with the same facts and
  wording as the `@coffeejson/react` cards. The document comes from `src`, a
  URL that serves one, or `d`, a share-link payload. The element's children
  are its fallback and stay when no document renders. `units`, `lang`,
  `viewer`, `viewer-label`, `labels` and `jsonld` are its other attributes.
  `labels` carries a `PartialLabels` object as JSON, and the element's
  `labels` property carries the same object for a page with script; both merge
  over the English defaults through `mergeLabels`, and the property wins while
  it is set. Its `coffeejson-load` and `coffeejson-error` events bubble, and
  every class name is a `::part()`.
  `@coffeejson/core/element/auto` registers it on import, and
  `defineCoffeeJson(tag?)` registers it under a name you choose. The package's
  main entry still imports nothing that needs a DOM.
- `documentJsonLd(doc, options?)` exports a whole document's JSON-LD: every
  recipe as a `Recipe` node, or, when the document has no recipe, every bean
  as a `Product` node.

### Changed

- `LabelSet` has `actions.download`, the text of the element's Download
  button, and `PartialLabels` and `mergeLabels` take it. `defaultLabels`
  carries "Download". A consumer that builds a whole `LabelSet` by hand adds
  the key; one that goes through `mergeLabels` sees no change.

## [1.1.0] — 2026-09-11

### Added

- `decodeDocumentText` is exported from the package entry point. 1.0.0
  documented it but did not export it.
- `beanJsonLd(doc, beanIndex, options?)` exports a bean as a schema.org
  `Product` node. The node has no `offers`. It links the roaster's own listing
  through `sameAs`.
- `GEAR_LABELS` and `gearLabelsFor(lang?)` give the gear registry's labels,
  keyed by language tag.
- `GearRef` has the optional `variant` member of format 1.1.

### Changed

- `FORMAT_VERSION` is `"1.1"`.
- `gearLabel(g, labels?)` resolves a known id against the registry's own
  labels and renders `variant` beside that label, rather than reading the
  display string off the document. The bundled map is keyed by language tag.
  For `custom` and an unknown id, it shows the producer's `label` as written.
  Without a `label`, it shows `brand` and `model`, then `variant`. In 1.0.0 it
  showed the producer's `label` first for every id.
- `normalize` and `recipeJsonLd` read gear through `gearLabel`. As a result,
  `brewerLabel`, `grinderLabel`, `basketLabel` and the JSON-LD `tool` names
  follow the same rule.
- The schemas under `@coffeejson/core/schema` are the 1.1 schemas. They accept
  `variant` on the Gear object. The authoring schema admits `ext`, and it
  rejects `brand` and `model` on registered gear.
