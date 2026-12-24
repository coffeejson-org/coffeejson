# Changelog

Changes to the CoffeeJSON **format** — the schema, the spec prose, and the
fixture corpus. The SDKs version independently
([Versioning & conformance](docs/spec/07-versioning.md#what-you-can-rely-on-today)).
The `coffeejson` version string tracks the format
([Versioning](docs/spec/07-versioning.md)). A wording-only release of the spec
takes a patch number, as in `1.1.1`. Documents declare `major.minor` only.
A correction is listed under **Corrected**. A new or replaced rule for reading a
document is listed under **Changed**, with the earlier rule if there was one. A
breaking change waits for a major
([How the format changes](docs/spec/07-versioning.md#how-the-format-changes)).
The layout follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [1.4] — 2026-12-24

### Added

- `finish_window_s` carries a whole brew's time that the source prints as a
  window: `min` and `max` in seconds from brew start, at least one of them. It
  is the same moment as `finish_s`, which stays one time, and a producer never
  writes a midpoint there. A consumer shows the window, and a timer runs to its
  `max`, or to `min` where there is no `max`. 1.3 had no member for it and sent
  a published window to `notes` or a step's `instruction`. A reader of an
  earlier minor ignores the member, so it shows no brew time for a document
  that states the window alone. Fixture: `finish-window`
  ([Recipe § Finish window](docs/spec/03-recipe.md#finish-window)).
- A validator SHOULD warn when `finish_s` lies outside `finish_window_s`, on a
  `to_water` lower than an earlier one, and on `method: "espresso"` without
  `basis: "yield"`
  ([Recipe § Finish window](docs/spec/03-recipe.md#finish-window),
  [§ Cumulative water](docs/spec/03-recipe.md#cumulative-water),
  [§ `method` vocabulary](docs/spec/03-recipe.md#method-vocabulary)).
- A consumer that cannot represent a recipe MAY skip it, and tells its user
  ([Versioning § Conformant consumer](docs/spec/07-versioning.md#conformant-consumer)).
- A consumer that edits an imported document SHOULD keep every member it did
  not change. From each localization it removes only the wording of the text it
  changed
  ([Overview § Preservation on re-share](docs/spec/01-overview.md#preservation-on-re-share)).
- A consumer MAY show its own estimate of a grinder setting, marked as its own,
  and MUST NOT emit it as `setting` beside the sender's `grinder`
  ([Recipe § Grind object](docs/spec/03-recipe.md#grind-object)).
- A producer SHOULD state `kind` on a step that adds no brew water
  ([Recipe § Step object](docs/spec/03-recipe.md#step-object)), and omits a
  piece of custom gear it has no name for
  ([Vocabularies § Gear registry](docs/spec/06-vocabularies.md#gear-registry)).
  One that merges sources renames a colliding `id` with its references
  ([Envelope § Association](docs/spec/02-envelope.md#association-explicit-reference)).
- `https://coffeejson.org/r` is a format host: any producer's share link can
  point at it. The page neither stores nor logs the payload, and its web server
  receives the payload in the request
  ([Transport § Deep-linking](docs/transport.md#deep-linking-and-the-fallback-page)).
- A reader that does not fetch a hosted document tells its user that the code
  points at one it did not open
  ([Transport § QR code](docs/transport.md#qr-code)).
- Three sets of [vectors](fixtures/README.md) that any implementation can run:
  `repair-vectors.json` for a reader that meets a document breaking a producer
  rule, `round-trip-vectors.json` for a consumer that writes back what it read,
  and `warning-vectors.json` for a validator. A scan vector pins a bare `+` in
  a share link.
- Two corpus documents that held a coffee alone carry the pour-over and the
  espresso recipe that their source page prints: `sweet-bloom-augusto-castillo`
  and `sweet-bloom-hermenegildo-marin`.

### Changed

Most of these are rules for reading. They change no document: every member
states what it stated, and no schema accepts more or less for them.

- A minor may add or replace a rule for reading a document. 1.3 named two kinds
  of change for a minor, additions and corrections
  ([Versioning § How the format changes](docs/spec/07-versioning.md#how-the-format-changes)).
- For brew water, 1 mL counts as 1 g. This is the format's nominal conversion, a
  convention and not a measurement: a recipe printed as 225 cc is brewed by
  pouring to 225 on a scale, and two readers of one file must show one figure.
  Earlier versions defined no conversion. So:
  - 15 g of coffee to 225 mL of water has the ratio 1:15, where it had none. A
    `ratio` stated beside such water is read as one beside a mass, so the
    measurements decide where the two differ.
  - A consumer shows `225 mL` or `225 g` and marks neither. It had to show a
    mass as its own estimate, such as `≈ 217 g`. An estimate from its own
    density model now stands beside the nominal figure, never in its place.
  - A volume and a mass compare on one scale, and a volume scales as a mass
    does.

  The conversion is for reading `water` and `to_water` alone. The file keeps
  `milliliter`, and a dose, a `yield` or an addition's `amount` stays a mass.
  Fixture: `water-by-volume-with-ratio`
  ([Recipe § Water quantity](docs/spec/03-recipe.md#water-quantity),
  [§ Ratio](docs/spec/03-recipe.md#ratio)).
- A consumer ignores a member of the wrong JSON type, at any depth, as it
  ignores an unknown one, and never refuses a document over it. It refuses a
  whole document only when it is not JSON, names no major the consumer
  supports, or holds no non-empty `beans` or `recipes`. 1.3 had no rule for
  such a member, so a consumer could refuse the document. A table lists what a
  consumer reads in place of a broken value
  ([Versioning § Repairs](docs/spec/07-versioning.md#repairs)).
- An element of `beans`, `recipes` or `tastings` that is not an object is
  ignored, and the rest of the document is read. In 1.3 an importer SHOULD have
  rejected the document, and a renderer MAY have skipped the element
  ([Envelope § Fields](docs/spec/02-envelope.md#fields)).
- Text shown to a person that is empty or whitespace alone reads as absent. A
  step with a blank `label` shows its `instruction`, gear falls back to the
  next name it has, and a blank localized `title` gives way to the recipe's
  own. A recipe with no `title`, or a blank one, is kept under a placeholder.
  1.3 had a reader treat a blank title as an invalid document, let a lenient
  one skip the recipe, show a placeholder or fall back from a localized title,
  and had no rule for other blank text
  ([Versioning § Repairs](docs/spec/07-versioning.md#repairs)).
- A mass, a quantity of brew water or a pressure at or below 0 reads as absent.
  A step whose `to_water` is 0 keeps its place and is not scheduled. 1.3 called
  such a quantity invalid and did not say how to read it
  ([Recipe § Water quantity](docs/spec/03-recipe.md#water-quantity)).
- Three more broken values have one reading, where 1.3 had none. Beside `min`
  or `max`, a consumer reads `value`. Beside `basis: "yield"`, it reads neither
  `water` nor `ratio`. A number in a grind's `setting` reads as its text, `22`
  as `"22"` ([Versioning § Repairs](docs/spec/07-versioning.md#repairs)).
- The recipe's `yield` stands in for a tasting's `measured.yield` only where the
  tasting states none. A weighed yield that a consumer cannot use, such as 0 g,
  gives no extraction yield. 1.3 did not say that the recipe's target must stay
  out of that figure ([Tasting § Measured](docs/spec/05-tasting.md#measured)).
- `custom` gear with no `label` shows its `brand` and `model`, and no name
  without them. 1.3 gave that order for an unknown `id` and ended it at the `id`
  itself, which for `custom` names nothing
  ([Recipe § Gear object](docs/spec/03-recipe.md#gear-object)).
- A consumer compares two grinder settings only when both name the same `id` and
  do not state two different `variant`s, because one `id` can cover generations
  whose dials differ. Where a `variant` is missing the settings can be compared,
  and the consumer shows the one that is stated. Case, spaces and punctuation
  make no difference between two `variant`s. 1.3 had no rule
  ([Vocabularies § Gear registry](docs/spec/06-vocabularies.md#gear-registry)).
- A consumer MUST form-decode a share link's query before it reads the payload,
  so a bare `+` is a space and a link that carries one is refused. 1.3 said how
  form decoding reads a `+`, and did not require it
  ([Transport § Encoding](docs/transport.md#encoding)).
- A validator is asked to warn of a localization's `steps` of another length
  than the recipe's only where the list is not empty. 1.3 asked on any other
  length ([Recipe § Localizations](docs/spec/03-recipe.md#localizations)).
- 29 corpus recipes state `finish_window_s`, each from its source page, and 20
  of them are espresso. None had a brew time as data before.
- The corpus document `tetsu-kasuya-4-6-basic` is in Japanese, the language of
  the page it cites, with the publisher's own English under `localizations`. No
  quantity changes.

### Fixed

These say what the text meant, and give the wording they replace.

- `to_water` is the brew water poured so far, the reading of a scale zeroed with
  the coffee in the brewer and any ice in the server. 1.3 said "in the cup",
  which a closed valve or a server of ice made wrong. It also said "pour-type
  steps only", where the data-guard rule schedules a step of any kind that
  carries `at_s` and `to_water`. The step keeps its kind
  ([Recipe § Step object](docs/spec/03-recipe.md#step-object)).
- Brew start is the moment water first meets the coffee, and for espresso the
  start of the pump, so `finish_s` includes `preinfusion_s`. 1.3 said "from
  start" and did not name the moment
  ([Recipe § Fields](docs/spec/03-recipe.md#fields)).
- `water` is what is poured over the coffee or loaded with it, without rinse or
  preheat water. 1.3 said "total brew water". A volume printed as the size of a
  cup is beverage, not `water`
  ([Recipe § Fields](docs/spec/03-recipe.md#fields),
  [§ Water quantity](docs/spec/03-recipe.md#water-quantity)).
- `yield` is what the brew produces before any addition joins it. 1.3 said both
  "in the cup" and "the beverage a brew produces"
  ([Recipe § Fields](docs/spec/03-recipe.md#fields)).
- A consumer reads the basis from `basis`, never from `method`. 1.3 said that
  `espresso` sets `basis: "yield"`, which is the producer's part
  ([Recipe § `method` vocabulary](docs/spec/03-recipe.md#method-vocabulary)).
- A stated origin `type` stands whatever the item count, so a blend may list one
  item. 1.3 did not say what a stated `blend` of one item means
  ([Bean § Origin object](docs/spec/04-bean.md#origin-object)).
- Quantities come from the recipe's own members, never from localized text
  ([Recipe § Localizations](docs/spec/03-recipe.md#localizations)).
- The schema's `format` keywords are assertions
  ([Versioning § The published schema](docs/spec/07-versioning.md#the-published-schema)).
- Five corpus documents follow their source pages: `sightglass-v60` in its
  pours, water temperature and filter, `onyx-monarch-fellow-series-1` in its
  shot time of 25 seconds, `equator-moka-pot` and `onibus-drip-iced` in the
  `kind` of a step that adds no brew water, and `lightup-acacia-hills-sl28` in
  the archived copy of a page that is gone.

### Corrected

- The `label` of `custom` gear is never empty and never whitespace alone,
  because nothing else names the gear. A reader treats a blank one in an old
  document as missing. Fixtures: `gear-custom-label-empty` and
  `gear-custom-label-blank`
  ([Recipe § Gear object](docs/spec/03-recipe.md#gear-object)).
- A producer MUST NOT write the same key twice in one object. What a consumer
  reads from an old document that does is undefined
  ([Envelope § JSON text](docs/spec/02-envelope.md#json-text)).

## [1.3] — 2026-12-04

### Added

- A CoffeeJSON file may take the extension `.coffeejson` where a platform
  types a file by its extension. `.json` stays canonical, a consumer accepts
  both, and neither changes the document
  ([Versioning § File extension](docs/spec/07-versioning.md#file-extension)).
- The gear registry file states its `version`, the date of its last change. An
  entry may carry `former_labels`, the labels it had before, and `names`, the
  name its maker publishes in a language with the page that prints it
  ([Vocabularies § Gear registry](docs/spec/06-vocabularies.md#gear-registry)).
- A producer SHOULD write `label` beside a registry gear `id`, so a consumer
  whose registry lacks the `id` still shows a name
  ([Recipe § Gear object](docs/spec/03-recipe.md#gear-object)).
- A consumer stores a gear `id` with the document's text beside it, picks a
  name when it shows one, and SHOULD NOT compare a stored `label` with the
  registry's, because a label may change and an `id` never does
  ([Vocabularies § Gear registry](docs/spec/06-vocabularies.md#gear-registry)).
- A producer SHOULD keep every step's `to_water` at or below the recipe's
  `water`, and SHOULD make the last step that carries `to_water` reach it. It
  is no MUST, because a recipe may add water outside its pours and a
  bloom-only recipe stops short
  ([Recipe § Cumulative water](docs/spec/03-recipe.md#cumulative-water)).

### Changed

- The authoring schema lists no gear ids. `@coffeejson/core` and
  `coffeejson validate --strict` look a gear `id` up in
  `registries/gear.json` and report `brand` or `model` beside one it carries,
  so a new registry entry changes no schema. Every document valid before stays
  valid, and `--strict` accepts what it accepted before
  ([Versioning § The published schema](docs/spec/07-versioning.md#the-published-schema)).
- `application/vnd.coffeejson+json` is submitted to IANA for registration in
  the vendor tree and is under review
  ([Versioning § Media type](docs/spec/07-versioning.md#media-type)).

### Fixed

- A consumer tells what a document carries by whether each member is present,
  never by the version it declares, because a document may declare a later
  minor than its members require
  ([Versioning § The version gate](docs/spec/07-versioning.md#the-version-gate)).

## [1.2] — 2026-12-01

### Corrected

- A recipe `title`, and a localization's `title`, must hold a character that
  is not whitespace ([Recipe § Fields](docs/spec/03-recipe.md#fields)). A
  reader treats an old document with a blank title as invalid. A lenient
  reader can instead skip that recipe or show a placeholder, and for a blank
  localized title show the recipe's own. Fixtures: `title-blank` and
  `localizations-title-blank`.

### Removed

- The gear aliases `toddy` and `wafo-basket`. A consumer treats each as an
  unknown id.
- The varietal alias `BM139`, which names Bourbon Mayaguez 139, not `Batian`.
  A consumer passes it through unchanged.
- Five corpus documents whose source page is gone:
  `onibus-honduras-edgardo-tinoco`, `onibus-kenya-gatomboya`,
  `saza-natsu-no-zeitaku`, `saza-kenya-natural` and
  `dak-orange-county-costa-rica`.

### Changed

- `https://coffeejson.org/schema/1.0` and
  `https://coffeejson.org/schema/authoring/1.0` serve the newest release, and
  change only at a release.
- A consumer reads either Base64 alphabet and ignores ASCII whitespace in a
  share-link payload ([Transport § Encoding](docs/transport.md#encoding)).
  Producers still emit base64url without padding.
- Six gear ids follow the maker's name, and each old id is an alias of its
  entry: `lelit-marax` (was `lelit-mara-x`), `mahlkonig-e80s`
  (`mahlkonig-e80`), `slayer-espresso-single-group` (`slayer-single-group`),
  `timemore-crystal-eye-b75` (`timemore-b75`), `timemore-chestnut-c3`
  (`timemore-c3`) and `wafo-soe-spirit` (`wafo-spirit`).
- An alias that names more than one product is removed, and a consumer treats
  it as an unknown id
  ([Registry governance](docs/spec/07-versioning.md#registry-governance)).
- A minor adds or corrects, and a break waits for a major
  ([How the format changes](docs/spec/07-versioning.md#how-the-format-changes)).
  Versioning no longer asks a consumer to record the minor it read a
  document under.
- `empty_document` is for a document whose `beans` and `recipes` are both
  empty ([import checklist](docs/integration-guide.md#consuming--the-import-checklist)).
- A gram-only consumer can convert a schedule in milliliters, and shows each
  converted value as converted
  ([Recipe § Water quantity](docs/spec/03-recipe.md#water-quantity)).

### Added

- Each release from 1.2.0 on is frozen under its full version, as in
  `https://coffeejson.org/spec/1.2.0/schema.json`
  ([Released versions](docs/spec/07-versioning.md#released-versions)).
- [Transport § Printed on a bag](docs/transport.md#printed-on-a-bag) says what
  a code printed on a coffee bag carries. No rule changed.
- The gear registry adds the `scale` and `kettle` roles and 180 entries. The
  varietal registry adds 73 varietals and 11 aliases.

### Fixed

- A consumer MUST accept a newer minor of the same major. Envelope said SHOULD.
- A marker outside MAJOR.MINOR, such as `"1"` or `"1.0.0"`, is
  `unsupported_version` ([Envelope § `coffeejson`](docs/spec/02-envelope.md#coffeejson)).
- A decompressed payload of exactly 8192 bytes is accepted, and a larger one
  is refused ([Transport § Encoding](docs/transport.md#encoding)).
- A pour is the difference from the nearest earlier step that carries
  `to_water`, or from zero
  ([Recipe § Cumulative water](docs/spec/03-recipe.md#cumulative-water)).
- The smallest valid document is one empty bean
  ([Envelope § Minimal valid document](docs/spec/02-envelope.md#minimal-valid-document)).
- `fellow-espresso-series-1` is a brewer, not a grinder.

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
