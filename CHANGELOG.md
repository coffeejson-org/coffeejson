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

- A scan vector pins a bare `+` in a share link's query: form decoding reads it
  as a space, which a reader removes as whitespace, so the payload shifts and
  is refused. The standard alphabet survives in a link only percent-encoded
  ([Transport § Encoding](docs/transport.md#encoding)).

### Corrected

- A producer MUST NOT write the same key twice in one object. An old document
  that does is nonconformant, and what a consumer reads from it is undefined
  ([Envelope § JSON text](docs/spec/02-envelope.md#json-text)).
- A consumer MUST form-decode a share link's query before it reads the payload,
  so a bare `+` is a space. An old link with a bare `+` is refused
  ([Transport § Encoding](docs/transport.md#encoding)).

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
