# Changelog

Changes to `@coffeejson/core`. Changes to the format itself are in the
[root changelog](https://github.com/coffeejson-org/coffeejson/blob/main/CHANGELOG.md).

## [1.6.1] — 2026-12-25

### Changed

- The README and the type comment say that a link carries at most 8192 bytes of
  JSON (`MAX_PAYLOAD_BYTES`), that `encodePayload` does not check it, and how to
  check: `decodePayload` on the payload says `too_large`, and the app offers the
  file.
- The `documentWarnings` message for `method: "espresso"` without
  `basis: "yield"` ends with what to do: set the basis, give the yield, and
  remove `water` and `ratio`. Without it, adding the member the schema asks for
  made a valid recipe that reads its yield as brew water.
- `defaultLabels.decodeErrors` words `not_json` and `unsupported_version` for
  the person who meets them: a link may have been cut off, and an update to the
  app may open the document. The README names `detail`, which says where the
  text breaks.

### Fixed

- The `<coffee-json>` element shows no Open link for a document from `src` that
  is past the size a link carries. No reader opened the link it showed. Download
  stays.

## [1.6.0] — 2026-12-24

### Added

- `normalize(document, { locale })` shows a document's human text in the
  reader's language where its publisher wrote one. `locale` is a BCP-47 tag or a
  list such as `navigator.languages`, matched by lookup, so `en-US` takes an
  `en` entry. Without it the view holds the document's own text, as before, and
  so it does for `null`, a number, or a list that holds one.
  `recipeJsonLd`, `beanJsonLd` and `documentJsonLd` take the same option, and
  the `<coffee-json>` element's `lang` attribute, which set the digits alone,
  picks the translation too.
- A normalized recipe carries `finishWindowS`, the window its source prints for
  the whole brew's time, and `Recipe` types `finish_window_s`.
  `fmtFinish(recipe)` gives the finish time, the window, or both as text, and
  the `<coffee-json>` element shows it. `recipeJsonLd` exports no `performTime`
  for a window, because that member holds one duration.
- `brewEndS(recipe)` gives the second a timer runs to: the stated finish, else
  the last second of the window. `timerState(recipe, elapsedS, acked)` finds
  that second itself. The call with `steps` and `finishS` works as before.
- `documentWarnings(document)` reports what the format has a validator warn of
  and no schema can state: `method: "espresso"` without `basis: "yield"`, a
  step's `to_water` below an earlier one, a `finish_s` outside its
  `finish_window_s`, a window whose `min` is above its `max`, an `id` that two
  elements of one collection share, a `bean_ref` or `recipe_ref` that matches no
  `id`, and a localization whose `steps` are not as many as the recipe's.
  Targets in grams and in milliliters compare on one scale. Where it warns is
  pinned by `fixtures/warning/warning-vectors.json` in the format's repository.
- A normalized recipe carries `ratioDerived`, true when its `ratio` comes from
  a window's midpoint. `formatRatio(ratio, derived)` marks such a ratio `≈`.
- `additionLine` gives one addition as a line of text. `additionKinds` in
  `mergeLabels` takes any addition type, so `{ milk: "ミルク" }` names milk.

### Changed

- `FORMAT_VERSION` is `"1.4"`.
- `normalize` counts brew water in `milliliter` as 1 g to the milliliter, as the
  format now defines. A recipe of 15 g of coffee and 225 mL of water has a
  `ratio` of 15, where it had none, and a `ratio` stated beside such water
  gives way to the measurements. A step's `pourDelta` is given from a target in
  grams to one in milliliters and back. `water` and `toWater` keep the unit the
  document states. A dose, a yield or an addition in `milliliter` still derives
  nothing.
- Text that is empty or whitespace alone reads as absent in `normalize`,
  `gearLabel` and the JSON-LD export. A step with a blank `label` gives its
  `instruction` as `text`, where it gave the blank, and gear with a blank
  `label`, `brand`, `model` or `variant` falls back to the next name it has. A
  blank `title` is `null`, as it is for a recipe that states none.
- `LabelSet` has `recipeFallback`, the text a card shows for a recipe with no
  title, and `PartialLabels` and `mergeLabels` take it. `defaultLabels` carries
  "Untitled recipe", and the `<coffee-json>` element shows it where it drew an
  empty heading. A consumer that builds a whole `LabelSet` by hand adds the
  key; one that goes through `mergeLabels` sees no change.
- `normalize` and the JSON-LD export read a mass, a quantity of brew water or a
  pressure at or below 0 as absent: `coffee`, `water`, `yield`, `pressure`, a
  step's `to_water`, an addition's `amount` and a tasting's `measured.yield`. A
  step whose target is 0 keeps its place with no target, and the next pour
  counts from the target before it. A view held a dose of 0 g, and
  `recipeJsonLd` exported "Pour to 0 g".
- A tasting's `extractionYield` is `null` where the tasting states a
  `measured.yield` that cannot be used. For one in an unknown unit it was
  computed from the recipe's target `yield`.
- `normalize` reads a `value` beside `min` or `max` as the value alone. The
  `Measurement` held all three.
- `normalize` reads a number in a grind's `setting` as its text, `22` as `"22"`.
  It dropped the setting.
- `normalize` ignores `water` on a yield-basis recipe, as it does a `ratio`, and
  `recipeJsonLd` lists no water for one. `summary` gave such a shot its water.
- A collection element that is not an object is ignored and does not count.
  `checkEnvelope`, and with it `decodePayload`, `decodeScanned` and
  `decodeDocumentText`, gives `empty_document` for a document whose only
  collection is `"recipes": [17]`, which decoded before. `documentJsonLd`
  exports the beans of a document whose `recipes` holds no object, where it
  exported nothing. `scopeToRecipe` and `scopeToBean` leave such an element out,
  and link a tasting to the one recipe or bean beside it.
- A refusal says what it found, in `detail`. `decodeDocumentText` gives the
  parser's message for `not_json`, and `checkEnvelope` a reason for
  `not_a_document` and `empty_document`. No kind changes, and a link's
  `not_json` still carries no detail.
- The schemas the package ships define `finish_window_s`, and refuse `custom`
  gear whose `label` is empty or whitespace alone.

### Fixed

- An addition keeps its `type`, `temperature` and `note` through `normalize`,
  and the `<coffee-json>` element shows them. A document's 60 g of milk at 65 °C
  showed as "Other · 60 g", and the format says a reader shows all of it.
- `summary` and the `<coffee-json>` element mark a ratio they derived from a
  window as an approximation. It looked like the author's number.
- `beanJsonLd` exports no region, producer, altitude, harvest or varietal of a
  stated blend that lists one item. It wrote that item's facts as the whole
  coffee's.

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
