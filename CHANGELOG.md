# Changelog

Changes to the CoffeeJSON **format** — the schema, the spec prose, and the
fixture corpus. The SDKs version independently
([Versioning & conformance](docs/spec/07-versioning.md#what-you-can-rely-on-today)).
The `coffeejson` version string tracks the format
([Versioning](docs/spec/07-versioning.md)). A wording-only release of the spec
takes a patch number, as in `1.1.1`. Documents declare `major.minor` only.
A correction is listed under **Corrected**, and a breaking change waits for a
major ([How the format changes](docs/spec/07-versioning.md#how-the-format-changes)).
The layout follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- **[Transport § Printed on a bag](docs/transport.md#printed-on-a-bag)** — how
  a producer chooses what a code printed on a coffee bag carries. A bag
  document holds one coffee, and a recipe is optional. The code carries what
  the label does not, so `description` and `roaster_notes` stay out of it. A
  producer states `roast_date` only on a code printed for one batch, and
  prints the self-contained, compressed form. This is guidance for producers
  under the existing QR binding. No rule about documents changed, and every
  reader that reads a share link already reads a bag.
- Two scan vectors, `bag-bean-only` and `bag-recommended`, pin a bag with no
  recipe and a bag with a recommended one.
- **`scale` and `kettle` are [gear registry](docs/spec/06-vocabularies.md#gear-registry)
  roles**, with ten scales and nine kettles. No recipe member takes either, so
  a document has nowhere to state one. Registry data: nothing bumps.
- **161 more gear entries in the existing roles, and 73 more varietals.** The
  gear is 93 grinders, 66 brewers and two baskets, the first `drip` and
  `capsule` brewers among them. Nine varietals already listed gain 11 aliases.
  [Vocabularies](docs/spec/06-vocabularies.md#gear-registry) no longer says
  `capsule` carries no entry, and lists five more `species` epithets.
- 66 of the new entries are on a list that a contributor sent:
  `1zpresso-diamond-a`, `1zpresso-j-max`, `1zpresso-j-ultra`,
  `1zpresso-jx-pro`, `1zpresso-k-max`, `1zpresso-k-plus`, `1zpresso-q-air`,
  `1zpresso-x-pro`, `1zpresso-x-ultra`, `baratza-forte-ap`,
  `baratza-forte-bg`, `baratza-sette-30`, `baratza-vario-plus`,
  `breville-barista-express-impress`, `breville-dose-control-pro`,
  `breville-smart-grinder-pro`, `ceado-e37s`, `ceado-e5p`, `comandante-c60`,
  `comandante-x25`, `cuisinart-dbm-8`, `delonghi-dedica-kg521`,
  `delonghi-kg79`, `df64v`, `df83`, `eureka-drogheria`, `eureka-mignon-crono`,
  `eureka-mignon-libra`, `eureka-mignon-silenzio`, `eureka-mignon-xl`,
  `fiorenzato-allground-classic`, `hario-mini-slim-plus`, `hario-skerton-pro`,
  `javapresse-manual`, `kafatek-monolith-conical`,
  `kafatek-monolith-flat-max`, `kingrinder-k0`, `kingrinder-k2`,
  `kingrinder-k4`, `kingrinder-k6`, `kingrinder-p0`, `kingrinder-p2`,
  `mahlkonig-e65s`, `mahlkonig-guatemala`, `mahlkonig-x54`, `mazzer-mini`,
  `mazzer-zm`, `option-o-lagom-casa`, `option-o-lagom-p100`,
  `oxo-conical-burr`, `porlex-mini`, `porlex-tall`, `rancilio-rocky`,
  `timemore-bricks-01s`, `timemore-chestnut-c5`, `timemore-chestnut-nano`,
  `timemore-chestnut-s3`, `timemore-chestnut-s5-pro`,
  `timemore-chestnut-slim`, `timemore-chestnut-x`, `timemore-millab-m01`,
  `timemore-sculptor-064`, `timemore-sculptor-064s`, `varia-vs6`,
  `wilfa-aroma` and `wilfa-uniform`.

### Changed

- **[Versioning § What you can rely on today](docs/spec/07-versioning.md#what-you-can-rely-on-today)
  names `coffeejson-python`** among the reference implementations, versioned on
  its own. Transport and the integration guide name it too. Wording only.
- **[Vocabularies § Gear registry](docs/spec/06-vocabularies.md#gear-registry)
  says the roles it names are the whole set.** A new one changes that section
  and the registry check together, not the registry alone.
- **Six published gear ids give way to ids that follow the name the maker
  prints**, and each old id is an alias of its entry: `lelit-marax`
  (`lelit-mara-x`), `mahlkonig-e80s` (`mahlkonig-e80`),
  `slayer-espresso-single-group` (`slayer-single-group`),
  `timemore-crystal-eye-b75` (`timemore-b75`), `timemore-chestnut-c3`
  (`timemore-c3`) and `wafo-soe-spirit` (`wafo-spirit`). Labels and models
  follow. A document that states an old id still names the same product.
- **`hario-switch` gains the alias `hario-v60-switch`**, and the model of
  `eureka-mignon-specialita` is `Mignon Specialità`, as its label already was.
- **[Versioning § Registry governance](docs/spec/07-versioning.md#registry-governance)
  says what happens to a published alias that names more than one product.** It
  is removed, it does not move to another entry, and a consumer treats it as
  an unknown id. [Vocabularies](docs/spec/06-vocabularies.md#gear-registry)
  says so too.
- **[Versioning § How the format changes](docs/spec/07-versioning.md#how-the-format-changes)
  replaces § Evolving 1.x in place.** A minor adds, a minor may correct, and a
  break waits for a major. The advice to record the minor a document was read
  under is gone, because a minor no longer relocates a field.
- **The [import checklist](docs/integration-guide.md#consuming--the-import-checklist)
  says when `empty_document` applies.** It is for a document whose `beans`
  and `recipes` are both empty. A valid document carrying only what a
  consumer does not read is not empty, and the consumer reports that in a
  message of its own. The error vocabulary is unchanged.
- **The [import checklist](docs/integration-guide.md#consuming--the-import-checklist)
  says how to use a grind `size`.** A user's own calibration of their grinder
  stays in the app, and the app shows it beside the sender's grind. Guidance
  only; no rule about documents changed.
- **[Recipe § Water quantity](docs/spec/03-recipe.md#water-quantity) says
  what a gram-only consumer does with a schedule in milliliters.** The
  section let a consumer convert by its own model and forbade presenting the
  result as the author's figure, but did not say what compliance looks like.
  A consumer whose timer runs on a scale may convert, and shows each
  converted value as converted. The import checklist says the same.
  Guidance only; no rule about documents changed.
- **[Transport § Encoding](docs/transport.md#encoding): a consumer reads
  either Base64 alphabet and ignores ASCII whitespace in a payload.** The
  rule said a payload outside the base64url alphabet was malformed, while
  the reference TypeScript package accepted the standard alphabet. A link
  that passes through a mail client, a chat app or text recognition comes
  back wrapped or re-encoded, and a lenient reader loses nothing by reading
  it. Any other character is still `malformed_base64`. Producers still emit
  base64url without padding. Four scan vectors pin it:
  `standard-alphabet`, `whitespace-in-payload`, `over-padded`, and
  `stray-character`, which keeps a decoder that skips every unknown
  character from passing.

### Corrected

- **A recipe `title` of whitespace alone is invalid.** The
  [recipe fields](docs/spec/03-recipe.md#fields) said a title is never
  empty, and the schema's `minLength: 1` let `"   "` through, so a producer
  passing the schema could publish a recipe with no visible name, and readers
  split on whether to accept it. The schema now requires a character that is
  not whitespace (`"pattern": "\\S"`) on `title` and on a localization's
  `title`, which displays in its place. A reader treats an old document with
  such a title as any invalid document. A lenient reader may instead skip that
  recipe or show a placeholder, or for a blank localized title show the
  recipe's own. Fixtures `title-blank` and `localizations-title-blank` pin the
  rule.

### Removed

- **`toddy` and `wafo-basket` are no longer gear aliases.** `toddy` was an
  alias of `toddy-cold-brew-system`, and the bare name is the company, which
  prefixes its other brewers. `wafo-basket` was an alias of the entry that is
  now `wafo-soe-spirit`, and the maker uses the phrase for its whole range.
  Each now matches no entry, so a consumer treats it as an unknown id. No
  document in the corpus uses either, and nothing bumps.
- **`BM139` is no longer an alias of `Batian`** in the
  [varietal registry](docs/spec/06-vocabularies.md#varietal-registry). The
  alias was wrong:
  [World Coffee Research](https://varieties.worldcoffeeresearch.org/varieties/bourbon-mayaguez-139)
  gives `BM139` as the short name of Bourbon Mayaguez 139, a different
  variety, and its
  [Batian page](https://varieties.worldcoffeeresearch.org/varieties/batian)
  does not use the code. The registry now maps `BM139` to no name, so a
  consumer passes it through unchanged, and one that holds a copy of the alias
  map drops the pair. No document changes, and nothing bumps. The two spec
  passages that showed the code no longer do.

### Fixed

- **`fellow-espresso-series-1` is a brewer, not a brewer and a grinder.** Its
  maker sells the grinder separately. `recipes/onyx-monarch-fellow-series-1.json`
  named it as the grinder too. The profile it transcribes gives a grind
  recommendation of `#2` and names no grinder, so the recipe keeps `setting`
  and drops `grinder`.
- **[Versioning § What you can rely on today](docs/spec/07-versioning.md#what-you-can-rely-on-today)
  named one version for all three reference packages**, and it had gone stale:
  `@coffeejson/core` and `@coffeejson/react` release together on one number and
  `coffeejson-swift` on its own. The row now says so instead of carrying a
  number that the next package release would make false. Wording only.
- **[Measurement object](docs/spec/03-recipe.md#measurement-object)'s `unit`
  row named brew `water` as the only member that takes `milliliter`.** A
  step's `to_water` takes it too, as Water quantity, Units and the schema
  already said. The row now names both, and the harness checks it against
  every member the schema lets state a volume. Wording only.
- **`fixtures/valid/water-by-volume.json` had no steps**, though its row in
  the fixture index says it carries per-pour targets in the same unit as its
  water. It now states three pours as cumulative `to_water` in `milliliter`,
  so a reader that drops a volume-stated pour schedule fails the corpus.
- **The [vocabulary index](docs/spec/06-vocabularies.md#index) left out
  members that use Units and the gear registry**: an addition's `amount` and
  `temperature`, a tasting's `measured.yield`, and `recipe.basket`. Each row
  now names every member by its full path, and the harness derives the list
  from the schema. In the schema, `basis` says a water-basis recipe requires
  `water` or `ratio`, as the recipe's own rule does, and the gear object names
  baskets beside brewers and grinders. Wording only.
- **[Transport § HTTP](docs/transport.md#http) said both reference
  SDKs expose the envelope check on its own.** Only `@coffeejson/core` does,
  as `checkEnvelope(value)`; the sentence now names that package alone.
  Wording only.
- **[Versioning § The published schema](docs/spec/07-versioning.md#the-published-schema)
  listed three rules for the authoring schema**, and it has four. It also
  rejects `brand` and `model` on gear whose `id` the registry carries, the
  rule 1.1 added; the paragraph now names it. Wording only.
- **The spec's example documents declared `"coffeejson": "1.0"`** while the
  format is 1.1, so an exporter copied from them announced the older minor.
  Every example in the specification and the README now declares `"1.1"`, and
  the harness checks that each one declares the current version. The fixtures
  keep `"1.0"` where they test a 1.0 document. Examples only.
- **The [export checklist](docs/integration-guide.md#producing--the-export-checklist)
  said nothing about gear.** Its first step now says to emit `id: "custom"`
  with a `label` for gear the registry does not carry, rather than a slug of
  the producer's own, and to omit `brand` and `model` beside a registered
  slug. Its second step names the authoring schema's gear rule beside the
  others. Wording only.
- **[Envelope § `coffeejson`](docs/spec/02-envelope.md#coffeejson) never
  said what a consumer reports for a marker outside MAJOR.MINOR.** The scan
  vectors `bare-major`, `leading-zero-major` and `patch-component` already
  expect `unsupported_version` for `"1"`, `"01.0"` and `"1.0.0"`, and the
  schema's pattern refuses all three. The section and the guide's error table
  now say so, and the import checklist tells an importer that reads only files
  to run the version vectors too. Wording only.

## [1.1] — 2026-09-11

### Added

- Every measurement's `value`, `min` and `max` — and an origin's `items` —
  carries a `description` in the published schema. They state what the
  [Measurement object](docs/spec/03-recipe.md#measurement-object)'s own
  description does not: that `value` **excludes** `min` and `max` rather than
  merely differing from them, which until now was legible only from a
  `dependentSchemas` clause; that either bound stands alone, because an
  open-ended window is a thing a source really states and not half of a broken
  range; and that `items` is never an empty array, because absence is how "not
  published" is said. Annotation only — no keyword changed, and every document
  valid before is valid after.
- A conformance fixture for an **unknown value in an open registry**, carried
  by a document from a later minor. The corpus already covered unknown
  *members* and a later *version* separately; an unrecognized registry value is
  neither, and it is the case the
  [fallback rules](docs/spec/06-vocabularies.md) exist for — an unknown member
  is ignored, an unknown value in a closed enum is invalid, and an unknown
  value in an open registry is displayed.
- **`variant` on the [Gear object](docs/spec/03-recipe.md#gear-object)** — the
  maker's own designation for the instance, as printed: a size (`02`, `185`,
  `MDN-41`), a material, a generation. A registry entry names a product family;
  `variant` names which one of it, so `hario-v60` covers every V60 without the
  registry growing a row per size and generation. Free text, never an enum: the
  varying axis differs per family. Optional and additive — every document valid
  before is valid after.
- **`roles` on a [gear registry](docs/spec/06-vocabularies.md#gear-registry)
  entry**, saying where it attaches — `brewer`, `grinder`, `basket` — with
  `category` narrowed to how a brewer brews, and `pour-over-machine`, `drip` and
  `capsule` added to it. An all-in-one carries more than one role, which one
  member could not express. Registry data: nothing bumps.
- **Thirty-three gear entries and twenty-six varietals.** The four per-dose
  basket slugs become two families, with the dose in `variant`. Every varietal
  entry now carries a `kind` and the `species` epithet it is sold as, both
  optional.

### Changed

- **A document that uses `variant` declares `"1.1"`.** A document that uses
  only 1.0 members can declare either, so **the corpus declares `"1.1"`
  throughout**: it is written against the current format, which is what the
  reference packages stamp
  ([Envelope § `coffeejson`](docs/spec/02-envelope.md#coffeejson)). Fixtures
  keep their own stamps, because a fixture's version is part of what it
  tests. The one for unknown registry values moves from `"1.1"` to `"1.2"`,
  so it still comes from a later minor.
- **[Versioning](docs/spec/07-versioning.md) states the release rules.** The
  spec text carries a patch number, as in `1.1.0`. A patch release fixes
  wording only. While the format evolves in place, a breaking change ships as
  the next minor and is marked **Breaking** here. `2.0` is kept for a
  fundamental change.
- **A stated `label` takes `variant` beside it when it does not already name
  it.** For `custom` and an id the registry does not carry, the producer's
  label is still shown as written, and a variant the label leaves out is
  rendered after it rather than dropped
  ([Recipe § Gear object](docs/spec/03-recipe.md#gear-object)).
- **A document that names registered gear omits `brand` and `model`.** The
  registry is authoritative for both, and a copy in the document only drifts
  from it. `label` keeps its own job — what the source itself called the thing,
  which is worth carrying when it wrote it in its own language. The strict
  authoring schema enforces the omission for registered ids and leaves it alone
  for an id the registry does not carry, which still needs the fallback.

### Removed

- **Four per-dose basket slugs and their aliases are retired** from the
  [gear registry](docs/spec/06-vocabularies.md#gear-registry):
  `ims-precision-18g` (`ims-precision-18`), `vst-precision-15g` (`vst-15g`),
  `vst-precision-18g` (`vst-18g`) and `vst-precision-20g` (`vst-20g`). Emit
  `ims-precision` or `vst-precision` with the dose in `variant`:
  `{ "id": "vst-precision", "variant": "18 g" }`. The old slugs do not resolve
  to a family, because the family does not identify the dose. A consumer
  treats them as unknown ids.

### Fixed

- **The gear matching rule never stated its last fallback.** A document can
  name gear with an id and nothing else, and the id is then the whole of what
  it says, so a consumer shows it. Both reference implementations already did.
  The prose stopped at `brand` / `model`
  ([Recipe § Gear object](docs/spec/03-recipe.md#gear-object),
  [Vocabularies § Gear registry](docs/spec/06-vocabularies.md#gear-registry)).
- **The [gear registry](docs/spec/06-vocabularies.md#gear-registry) chapter
  contradicted itself.** Its granularity rule told a producer to put a size in
  `model`; its matching rule three paragraphs later said `model` is the fallback
  for `custom` and unrecognized ids only — so a stated size was written into the
  one member a conformant consumer would not read. Both now say `variant`.

- The **authoring schema** admits the reserved
  [`ext`](docs/spec/07-versioning.md#reserved-extensions) member on every entity
  it defines. It closed every object without exempting it, so a document
  carrying vendor data failed the producer lint with the error a typo produces.
  A [localization](docs/spec/03-recipe.md#localizations) is the exception and
  still refuses it: an overlay carries wording, and `ext` is not wording. The
  member must be an object with non-empty keys — the shape the reservation
  states — while its contents stay unconstrained. The runtime conformance
  schema is unchanged.

## [1.0] — 2026-08-29

The initial published format: document envelope, recipes, beans, tastings, the
shared vocabularies, and the transport binding.

### Added

- **Recipes** — quantities with explicit canonical units, dose:yield `basis`,
  ordered steps with typed kinds, structured grind, gear references, and
  attribution (`author`, `based_on`).
- **Beans** — roaster as a party, origin items, process, roast level, altitude.
- **Tastings** — a brewed cup's attributed impression and measured reading.
- **Envelope** — a `coffeejson` version string with top-level `recipes[]`,
  `beans[]`, and `tastings[]`, referenced by id.
- **Espresso** ships whole on a dose:yield basis; the *dynamic* pressure/flow
  layer is reserved.
- **Vocabularies** are tiered — closed where the value set is finite, open with
  a fallback where it is not.
- **Transport** — a document carried in a URL or QR code as unpadded base64url,
  plain or zlib-compressed.
- **JSON-LD export** — a documented mapping to schema.org/Recipe that emits only
  what the document says.
