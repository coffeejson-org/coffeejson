# Changelog

Changes to `@coffeejson/core`. Changes to the format itself are in the
[root changelog](https://github.com/coffeejson-org/coffeejson/blob/main/CHANGELOG.md).

## [Unreleased]

### Added

- The gear labels and the shipped authoring schema carry
  `technivorm-moccamaster` and 23 grinders, which the gear registry now lists.
- They also carry 26 more grinders.
- They also carry 18 manual brewers.
- They also carry 26 espresso machines, one of them a capsule brewer.
- They also carry 18 automatic filter brewers, three stovetop brewers and two baskets.
- They also carry ten scales and nine kettles.
- `sage-barista-pro` resolves to the label of `breville-barista-pro`.
- They also carry 43 more grinders, and `sage-smart-grinder-pro` resolves to
  the label of `breville-smart-grinder-pro`.
- They also carry `timemore-chestnut-c2s`. `hario-v60-switch` resolves to the
  label of `hario-switch`.

### Changed

- **Six gear labels follow the name the maker prints**, under a new id and
  under the published id it replaces: `lelit-marax`, `mahlkonig-e80s`,
  `slayer-espresso-single-group`, `timemore-crystal-eye-b75`,
  `timemore-chestnut-c3` and `wafo-soe-spirit`.
- **`toddy` and `wafo-basket` resolve to no label.** Each is an unknown id now,
  so `gearLabel` falls back as it does for any other. The shipped authoring
  schema no longer lists either.
- **The schema the package ships rejects a recipe `title` of whitespace
  alone**, on the recipe and on a localization, following the format's
  Unreleased correction. A document that validated with `"title": "   "` no
  longer does.
- **`normalize` reads an absent `basis` as `water`, and never reads the
  basis from `method`.** A recipe stating only `coffee` and `yield` came
  back with `isEspresso: true`, and a recipe stating no quantity at all took
  its basis from `method: "espresso"`. The Vocabularies chapter says an
  absent `basis` is `water` and `method` is descriptive only. Now only an
  unrecognized `basis` is derived from the quantities present, and a recipe
  with none of them to go on reads as water-basis. A yield-basis recipe
  states `basis: "yield"`, as the schema already requires.

### Fixed

- **A share-link payload with ASCII whitespace in it now decodes.** The
  decoder re-padded the payload before the whitespace came out, so a line
  break or a space usually left it padded to the wrong length and it was
  reported as `malformed_base64`. Transport § Encoding now says a consumer
  ignores ASCII whitespace, and the decoder removes it first. The standard
  Base64 alphabet was already accepted.
- **A payload with more `=` padding than it needs now decodes.** The
  decoder re-padded on top of the padding already there, so a payload of a
  whole number of quanta followed by `=` was `malformed_base64`. Trailing
  `=` is now removed before the payload is re-padded.

- **A measurement in a unit outside the Units vocabulary now reads as
  absent.** `normalize` kept any `unit` string, so `{ "value": 250, "unit":
  "g" }` came back as a measurement only the formatters blanked, and a
  caller reading `water` or a step's `toWater` received a unit the format
  does not define. The recipe chapter says a consumer MUST treat such a
  measurement as absent, and `normalize` now returns `null` for it, as it
  does for a measurement with no magnitude. A recipe card shows no target
  for such a step instead of an empty placeholder.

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
