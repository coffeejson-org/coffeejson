# The reference SDKs, and building a reader yourself

The reference implementations ship beside the specification.

Names below are the exact exports. Read the package's own README for the
signatures and for anything added since.

## `@coffeejson/core`

The TypeScript core, on npm. `npm install @coffeejson/core`, or `pnpm add` or
`bun add`. Its source is this repository's `packages/core/README.md` and the
code beside it.

**The intake.** `decodeScanned(text)` is the whole share-link binding as one
call. `decodePayload` and `encodePayload` are the layer beneath it.
`payloadFromLocation(search)` reads the `?d=` query.

`checkEnvelope(value)` applies the same envelope rules, with the same reasons,
to an already-parsed JSON value. It is the call for a document that arrives with
no transport in front of it. Discard a leading byte-order mark before you parse
file text, because a bare JSON parse throws on it.

Success is a `DecodedDocument`. Its elements are `unknown`, and `normalize` is
the typed read.

**The failure vocabulary.** `DECODE_ERROR_KINDS` enumerates the reasons and
`defaultLabels.decodeErrors` words each one. Build your copy by mapping over
the array rather than by writing a literal, so a reason the format grows is a
missing key at build time instead of a blank at runtime. `MAX_PAYLOAD_BYTES`
is the cap. `FORMAT_VERSION` is what you stamp, `SUPPORTED_MAJOR` what this
build reads, and `MEDIA_TYPE` the type a document travels under.

**The read.** `normalize(unknown)` is a total function. Any JSON value in, a
well-typed view model out.

It projects a chosen subset of each entity. Read the fields it leaves out from
the document itself, and `packages/core/README.md`, under Install, lists them. A
step's `text` is its `label`, or its `instruction` when the step has no label, so a
consumer that needs both reads them off the document.

**The vocabularies.** `BREW_METHODS`, `STEP_KINDS` with `DEFAULT_STEP_KIND`,
`PROCESSES`, `ROAST_LEVELS`, `BEAN_FORMS`, `FILTER_MATERIALS`, `GRIND_SIZES`,
`QUANTITY_BASES` with `DEFAULT_QUANTITY_BASIS`, `ORIGIN_TYPES`, `PARTY_TYPES`,
`PREFERRED_EXTRACTIONS`. The units are five arrays rather than one, because the
schema constrains each dimension separately, and `UNITS` is their union. The
two open registries vend their recommended values as
`RECOMMENDED_ADDITION_TYPES` and `RECOMMENDED_PRODUCER_ROLES`.

**A union names what this build knows, never what a document may say.** Match
against them. Do not gate on them.

**The schema.** `@coffeejson/core/schema` is the runtime schema and
`@coffeejson/core/schema/authoring` the strict authoring variant, both shipped
with the package, so a build-time validator is offline and locked to the
version it installed. The package brings no validator of its own. No schema
lists gear ids. The package also ships the gear registry, `registries/gear.json`,
and `gearRegistryIssues(document, registry)` looks a document's gear up in it.

**The rest.** `recipeJsonLd(doc, index, options)` exports a recipe as
schema.org `Recipe` JSON-LD, returning `null` when the input is unexportable.
`safeUrl` is a scheme allowlist for anything that becomes an `href`.
`summary()` writes link-preview one-liners, and `fmtMeasurement`, `fmtClock`,
`formatRatio` and `vocabularyLabel` render the rest.

When serializing JSON-LD into an inline `<script>`, escape `<` so no string
member can close the tag.

**The element.** `<coffee-json>` draws a document as a card in any page, with
no framework. Import `@coffeejson/core/element/auto` to register it, or call
`defineCoffeeJson(tag)` from `@coffeejson/core/element` to register it under a
name of your own. Its attributes, events and styling are in
`packages/core/README.md`, under The `<coffee-json>` element.

## `@coffeejson/react`

The React components, on npm. `npm install @coffeejson/react @coffeejson/core`,
or `pnpm add` or `bun add`.

`CoffeeJSONView` renders a whole document. `RecipeCard` and `BeanCard` render
one entity each from a `normalize` projection. `BrewAlong` is the brew timer,
with `useBrewAlong(recipe)` as the clock beneath it, and `StepCard`,
`Countdown`, `Timeline`, `StepList`, `PourCounter` and `BrewControls` for
arrangements it does not cover. `hasSchedule(recipe)` from the core package
answers whether to offer a timer.

Before you style a card, read `packages/react/README.md`, under Styling contract
(frozen).

Configuration climbs in four steps, and reaching for the last one first is the
common mistake. The steps are `show`, `labels`, `classNames` and `components`,
in `packages/react/README.md`, under Display configuration.
Each label table is keyed by its vocabulary, so a token the format grows is a
compile error rather than a slug on a card.

## `coffeejson-swift`

The Swift core. Apple platforms only. Add
`https://github.com/coffeejson-org/coffeejson-swift` as a Swift package
dependency.

**Transport.** `ShareLink.importDocument(fromScanned:)` for text a scanner
hands you, `ShareLink.importDocument(from:)` for a `URL`, and
`ShareLink.shareURL(forEncodedDocument:host:)` in the other direction. Every
failure is an `ImportError` whose `kind` names it in the format's shared
vocabulary, and which is `nil` for a validation fault.

**Codec.** `Codec.currentVersion` is what an emit stamps and
`Codec.supportedMajorVersion` the major this build reads. `Codec.encode(_:)`
takes a `Document` and is the typed projection alone, with no raw.

**The projections.** `ImportedDocument`, `ImportedRecipe`, `ImportedBean` and
`ImportedTasting` are the read layer. A recipe's and a coffee's whole wire
object rides `ImportedRecipe.rawJSON` and `ImportedBean.rawJSON`: every member
and value, and not the bytes as sent.

- **A dated field is a day, not an instant.** `roast_date` and `date_published`
  project as `CalendarDay`. The consumer converts to a `Date` with its own
  calendar.
- **A quantity may state a window.** The plain accessors return `nil` for a
  window. The `midpoint` accessors vend one for a surface that must label it as
  derived, and `derivedQuantities` records which ones were derived.
- **A localization lines up with its steps, or it is discarded.** Read per-step
  wording through `steps(pairedWith:)` rather than by indexing.

**The `Known*` views.** One type per closed set the schema defines, plus one
per unit dimension. They are views, never gates. **`nil` means outside this set
and nothing more**, never a folded `other`. For an absent field, read
`KnownStepKind.whenUnstated` and `QuantityBasis.whenUnstated`.

**The export seam.** Conform your model to `RecipeConvertible` or
`BeanConvertible`, then call
`Codec.encode(beans:recipes:tastings:generator:)`. `references/patterns.md`
states the contract this implements.

**Testing.** `CoffeeJSONSchemaTesting` is a second library product, for test
targets only, and never linked into a shipping target. `SchemaSource` finds the
schema in a spec checkout. Gate each test on `SchemaSource.isAvailable`.
`SchemaSource.scanVectorsPath` names the shared scan-vector corpus.

## `coffeejson-python`

The Python core, on PyPI as `coffeejson`. `pip install coffeejson`, or
`uv add coffeejson`. Its source and README are at
`https://github.com/coffeejson-org/coffeejson-python`.

**The intake.** `decode_scanned(text)` is the whole share-link binding as one
call, with `decode_payload` beneath it. `decode_document_text` and
`decode_document_bytes` read a file, and `check_envelope(value)` applies the
same envelope rules to an already-parsed value. Each returns the document as a
`dict`. A failure raises `DecodeError`, whose `kind` is one of
`DECODE_ERROR_KINDS`, the format's shared vocabulary.

**The checks.** `validate(document)` gives the schema's issues and `is_valid`
answers yes or no. `gear_registry_issues` looks a document's gear up in the
registry the package ships, and `document_warnings` reports what a validator
warns of and no schema can state. None of them is an import gate.

**The read.** `normalize(value)` is a total function, as in `@coffeejson/core`,
and returns a `NormalizedDoc`.

**The write.** `encode_payload` and `share_url` build a share link, with
numbers spelled as the reference encoder spells them. `dumps` and `dump` write
a document as the text of a file.

**The rest.** `FORMAT_VERSION`, `SUPPORTED_MAJOR` and `MEDIA_TYPE`, the
vocabularies under the names `@coffeejson/core` gives them,
`convert_measurement`, and `gear_label` with `gear_labels_for`.
`python -m coffeejson` is the command line: `validate`, `decode` and `encode`.

## Building a reader in another language

What you implement from the prose, in this order.

1. `docs/transport.md`, section Encoding, and section Compression for the
   discriminator.
2. The envelope and the version gate, from `docs/spec/02-envelope.md` and
   `docs/spec/07-versioning.md`, section The version gate.
3. The forward-compatibility contract, from `docs/spec/01-overview.md`.
4. The fallbacks, from the index table in `docs/spec/06-vocabularies.md`.

Report the twelve failure names as the format spells them, or map them to your
language's idiom in one table and keep the wire spelling in your tests.
`references/conformance.md` covers running all three corpora.
