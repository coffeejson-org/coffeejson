# Versioning & conformance

This chapter is part of CoffeeJSON v1.4.

## What you can rely on today

The rules in this chapter govern the format, not its SDKs. A document's
`coffeejson` version says nothing about a package's API version.

| Surface | Status | What that means for you |
|---|---|---|
| The wire format (`coffeejson: "1.4"`) | **Early** | The shape is settled and validated against a fixture corpus. It changes only as [How the format changes](#how-the-format-changes) says. |
| The JSON Schema at its `$id` | **Stable address** | `https://coffeejson.org/schema/1.0` keeps resolving. Each 1.x release re-publishes it in place ([The published schema](#the-published-schema)). |
| `@coffeejson/core`, `@coffeejson/react`, `coffeejson-swift`, `coffeejson-python` | **Semver, versioned apart from the format** | Reference implementations that track the format. `@coffeejson/core` and `@coffeejson/react` release together on one number, and `coffeejson-swift` and `coffeejson-python` each on its own. A breaking API change is a major bump. A format change ships as a package release. Each package states its own coverage in its README. |

If you validate against the schema, pin a copy of it. The
[changelog](https://github.com/coffeejson-org/coffeejson/blob/1.4/CHANGELOG.md) and the [versioned schema
snapshots](#released-versions) are the signal.

## Versioning

The `coffeejson` envelope field carries the [semantic version](https://semver.org)
of the specification a document conforms to.

### How the format changes

- **Additive by default.** Within a major version, a minor adds optional
  fields and vocabulary values. Consumers ignore what they do not recognize
  (the [forward-compatibility contract](01-overview.md)).
- **Corrections.** A minor may tighten validation where a value was never
  meaningful or this prose already ruled it out. The
  [changelog](https://github.com/coffeejson-org/coffeejson/blob/1.4/CHANGELOG.md) lists each one under **Corrected**, with what
  a reader does with an old document. A correction never changes what a
  meaningful document means.
- **Reading rules.** A minor may add or replace a rule for what a consumer does
  with a document, where every member still states what it stated. A figure that
  a consumer derives may change, and a consumer that followed the earlier rule
  may have to change too. The changelog lists each one under **Changed**, with
  the earlier rule if there was one. A consumer reads every document of a major
  by the rules of the text it implements, whatever minor the document declares.
- **Breaks wait for a major.** A change to the meaning or shape of a
  meaningful document ships in the next major, deprecated in a minor first.
  Removing a field, changing a field's type, repurposing a value, and making
  an optional field required are all breaks.

The specification text carries a **patch** component as well, as in `1.1.0`. A
patch release fixes wording only and never changes the data model. A document
declares `major.minor` only, so a patch release does not change the version a
document declares.

**The required-unit trap.** A new [unit](06-vocabularies.md#units) is only
additive for **optional** measurements. A consumer treats an unrecognized unit
as absent ([Conformance](#conformant-consumer)). That is harmless on an optional
field like `water_temp`, but on a **required** measurement it deletes the field.
A consumer of an earlier minor would read a `coffee` in a new unit as *no dose
at all*. So a minor can add units usable on optional measurements. A unit
intended for a required measurement (`coffee`, `water`, `yield`) is a breaking
change in effect and waits for a major. The
alternative, a producer that emits the 1.0 unit beside its preferred one, is not
modeled. Emit required measurements in the units 1.0 defines. `milliliter` on
`water` is the one such unit 1.0 itself defines.

**The required-quantity trap.** A new [`basis`](06-vocabularies.md#basis) value
changes *which* required quantity a recipe states, so an older consumer reads
such a recipe as missing its brew quantity entirely. A new `basis` value is
breaking in effect and waits for a major. For a consumer that meets an unknown
one, see
[Vocabularies § `basis`](06-vocabularies.md#basis).

### The published schema

The [JSON Schema](schema.json) published at
`https://coffeejson.org/schema/1.0` is a **producer gate for the current
minor**. It rejects vocabulary values a newer minor may later define. Each
release **re-publishes the schema at that address**, and nothing changes there
between releases. The schema holds the union of that major line's values, so
release cadence bounds the gap a producer sees. It is **never an inbound import
gate**. A consumer MUST NOT reject a document because it fails schema validation on
vocabulary values introduced by a newer minor. The [fallback
rules](06-vocabularies.md) govern import.

The schema's `format` keywords are assertions. A validator runs with format
assertion on. One that reads `format` as an annotation passes a `roast_date` of
`2026-02-30`.

An **authoring variant**
([`coffeejson-1.0.authoring.schema.json`](authoring.schema.json))
is generated from this schema and published at
`https://coffeejson.org/schema/authoring/1.0`. It adds three rules:

- It closes every object except the reserved [`ext`](#reserved-extensions)
  member, which a [localization](03-recipe.md#localizations) refuses too. The
  open runtime schema accepts a typo'd field name silently.
- It requires optional arrays to be non-empty. A producer omits an empty one.
- It requires [`bean_ref`](03-recipe.md#bean_ref) on every recipe once a
  document carries more than one bean. A second bean stops
  [co-location](02-envelope.md#association-co-location), so a recipe without
  `bean_ref` becomes unlinked.

The runtime schema accepts a document that breaks any of the three. The
authoring variant is a strict producer lint, never a conformance or import gate.

**No schema lists gear ids.** Whether a [Gear object](03-recipe.md#gear-object)'s
`id` is in the [gear registry](06-vocabularies.md#gear-registry) is a lookup in
`registries/gear.json`, which the tools make: `@coffeejson/core`'s
`gearRegistryIssues` and `coffeejson validate --strict` report `brand` or
`model` beside an `id` or alias the file carries. A producer **SHOULD** omit
both beside a known `id`, because the registry is authoritative for both. An
`id` the file lacks is not reported, so a document may name gear a newer
registry carries. Like the authoring variant, the lookup is a producer lint,
never a conformance or import gate.

### Released versions

Each release of this specification from 1.2.0 on is frozen under its full
version, as in
`https://coffeejson.org/spec/1.2.0/schema.json`. A release holds `schema.json`,
`authoring.schema.json`, the chapters, and `transport.md`. Each frozen schema
has its own `$id`, which is its address. A frozen file never changes, and a fix
ships in the next release. `https://coffeejson.org/schema/1.0` holds the schema
of the newest 1.x release.

### Reserved extensions

Some growth areas are **named but not defined**, so each can be added within
the 1.x line without a breaking change. A producer **MUST NOT** emit reserved
fields as if they were defined. A consumer ignores an unknown member
([forward-compatibility contract](01-overview.md#the-forward-compatibility-contract-summary)).

1. **A professional cup-scoring module.** The consumer half of this is in
   the format as the [Tasting](05-tasting.md#fields) entity. A tasting is
   distinct from [`bean.roaster_notes`](04-bean.md#roaster-notes). Notes are
   the roaster's attributed claim. A tasting is one drinker's evaluation of one
   cup.

   What stays reserved is the **professional** layer: a panel that scores
   coded samples on a named system. That system is the 2004 cupping form, the
   2024 Coffee Value Assessment, or a house scale. It is a different artifact
   from the Tasting object, with a different author, cardinality and audience.
   It is not a missing Tasting field. A score without a declared system is a
   number a consumer can only misread. A scoring module names its system, its
   attributes and its scale, or it does not ship.
2. **Pressure / flow profiling.** What stays reserved is a named, multi-phase,
   machine-executable pressure or flow profile (Decent-style shot files, a
   roaster's named preset). The format carries the nominal numbers and free-text phase
   instructions ([Recipe § Espresso](03-recipe.md#espresso-dose--yield)). A
   structured profile object waits for real consumer pull.
3. **Descriptor normalization.** Aligning `roaster_notes` (and a future
   `tasting`) to the [Coffee Taster's Flavor Wheel](https://sca.coffee)
   lexicon — the Specialty Coffee Association and World Coffee Research
   artifact.
4. **A water profile.** A structured brew-water specification: TDS/hardness
   targets or a named mineral profile ("60 ppm", Third Wave Water). Waits for
   a producer/consumer that exchanges it.
5. **A vendor-extension member `ext`.** The named home for *third-party*
   data. Every other entry here reserves a future *first-party* shape. An
   application with private data that belongs in the document **SHOULD NOT**
   invent bare members on entities this specification defines. It **SHOULD**
   carry the data under `ext`, keyed by a vendor identifier
   (`"ext": { "app.example": { … } }`), or propose the field for the format
   itself. Vendors define what `ext` contains, so it is the one reserved name
   whose *use* is permitted today. A vendor field that proves out can be
   promoted to a defined optional field in a later minor. The original `ext`
   data stays valid vendor data. Nothing renames. The full mechanism
   (identifier grammar, promotion process) is defined when a real adopter needs
   it. Until then the reservation is the convention.

### The version gate

A consumer decides support by the **major** component of `coffeejson`:

| Document major | Consumer behavior |
| --- | --- |
| Older or equal, supported | Process normally; ignore unknown fields. |
| Same major, newer minor | Accept; rely on forward-compatibility. |
| Newer major | **MAY reject.** SHOULD show a clear "unsupported version — please update" message rather than failing opaquely. |

A consumer **MUST NOT** silently misinterpret a newer major version as if it
were its own.

A consumer tells what a document carries by whether each member is present,
never by the version it declares. The version says which rules its producer
followed, not which ones a consumer reads it by, and a document may declare a
later minor than any member it uses requires ([Envelope §
`coffeejson`](02-envelope.md#coffeejson)).

## Media type

The media type for a CoffeeJSON document is:

```
application/vnd.coffeejson+json
```

It was submitted to IANA for registration in the vendor tree on 2026-12-04 and
is under review, so it is not yet registered. It is the recommended type for
`Content-Type` headers and file associations.

## File extension

A CoffeeJSON file contains exactly one CoffeeJSON
[document](02-envelope.md), in any envelope shape: a `recipes` array, a
`beans` array, or both. Its extension is `.json` or `.coffeejson`.

- **`.json` is canonical.** A consumer **MUST** accept a document in a `.json`
  file.
- **`.coffeejson` is optional.** A producer **MAY** write it where a platform
  types a file by its extension: a file at rest, or one arriving through a
  file manager or share sheet, is typed that way, and `.json` names every JSON
  file. A consumer **MUST** accept a document in a `.coffeejson` file.
- **The extension does not change the document.** The same bytes are the same
  document under either name.

## Conformance

### Conformant document

A document is **conformant** to CoffeeJSON if:

1. It is a JSON object with a `coffeejson` string whose major version is `1`.
2. It contains **at least one** of `beans` or `recipes`, present and non-empty
   (the [envelope rule](02-envelope.md)).
3. Every Recipe in `recipes` has the required `title` and `coffee`, plus its
   `basis`'s stated brew quantity. That is `water` **or** `ratio` for
   `basis: "water"` (or absent, the default) — each fixes the other against the
   dose. For `basis: "yield"` it is `yield` instead, with neither `water` nor
   `ratio` ([Recipe § Espresso](03-recipe.md#espresso-dose--yield)). Each typed field
   that is present matches the type given in [Recipe](03-recipe.md) /
   [Bean](04-bean.md).

Unknown members at any level do **not** make a document non-conformant.

The smallest conformant document is the
[minimal valid document](02-envelope.md#minimal-valid-document).

### Conformant producer

A producer is conformant if every document it emits is conformant and it
obeys six rules. It emits required fields. It emits URL-valued fields in
**URI form** (punycode hostname, percent-encoded path, the form a browser's
address bar copies out). It emits the linking members — `id`, `bean_ref`,
`recipe_ref` — in Unicode **NFC** normalization, and SHOULD emit human-text
strings in NFC too ([Envelope §
Association](02-envelope.md#association-explicit-reference)). It serializes
[derived step labels as absent](03-recipe.md). It does not emit reserved
fields ([Reserved extensions](#reserved-extensions)) as if they were defined. It
writes no key twice in one object ([Envelope § JSON
text](02-envelope.md#json-text)).

### Conformant consumer

A consumer is conformant if it:

- accepts every conformant document of a supported major version;
- **ignores unknown** members and maps unknown enum values per each
  [vocabulary's rule](06-vocabularies.md), and never rejects a document
  because it fails schema validation on values from a newer minor
  ([The published schema](#the-published-schema));
- **converts** any recognized [unit](06-vocabularies.md#units) to its own
  canonical store and treats an unrecognized unit as absent;
- **preserves step array order** and shows, rather than fails on, step kinds
  it does not model;
- **reads a document that breaks a producer rule** as [Repairs](#repairs)
  says, and refuses only what that section names;
- never depends on the informational `generator` field.

A consumer **MAY** also validate against the
[JSON Schema](schema.json), but the prose
specification is authoritative where the two differ.

A consumer that cannot represent a recipe, such as a pour-over timer given an
espresso recipe, **MAY** skip that recipe, and it tells its user that it did.
It reads the rest of the document.

Two more behaviors are RECOMMENDED. When a consumer re-emits a
document it did not author, it **SHOULD** preserve the members it did not
recognize
([Overview § Preservation on re-share](01-overview.md#preservation-on-re-share)).
A consumer that scans QR codes or accepts links **SHOULD** attempt payload
extraction on any host's URL, not only its own
([Transport § Accepting links from any host](transport.md#accepting-links-from-any-host)).

### Repairs

A document can break a producer rule and still say a great deal. The schema
and a validator tell its producer what is wrong, and a consumer reads what it
can.

**A member of the wrong JSON type is ignored**, as an unknown member is
([Overview § The forward-compatibility
contract](01-overview.md#the-forward-compatibility-contract-summary)): a string
where a number belongs, an array where an object belongs, or `null`. An element
of the wrong type in an array is ignored, and the array keeps its other
elements in their order. A consumer **MUST NOT** refuse a document because a
member has the wrong JSON type, at any depth. Where the table below repairs a
member, the consumer reads the repair instead.

**Text shown to a person that is empty or whitespace alone reads as absent.** A
consumer **MUST** read it so in every document, whether or not a schema accepts
it. A step with a blank `label` shows its `instruction`, gear falls back to the
next name it has, a blank localized `title` gives way to the recipe's own, and
a recipe with no title shows a placeholder of the consumer's. The rule does not
reach `id`, `bean_ref` or `recipe_ref`, which are compared exactly.

**Any other value that breaks a producer rule** is the consumer's to show or to
leave out, where neither this section nor another chapter says how to read it.
It is never a reason to refuse a document.

**A consumer refuses a whole document only when** it is not JSON, when its
`coffeejson` member is missing, is not a string or names no major the consumer
supports ([The version gate](#the-version-gate)), or when, with the members of
the wrong type ignored, it holds neither a non-empty `beans` nor a non-empty
`recipes`. An element of a collection that is not an object is ignored too and
does not count, so a collection left with no object is empty
([Envelope § Fields](02-envelope.md#fields)). The list is about a document once
it is decoded: what a consumer rejects of a link's payload before that is in
[Transport § Encoding](transport.md#encoding).

**An ignored member can be one a recipe needs.** A recipe left without its
`coffee`, with neither `water` nor `ratio` on a water basis, or without its
`yield` on a yield basis, is read without that member where the consumer can
show it. Otherwise the consumer skips the recipe and says so, as [Conformant
consumer](#conformant-consumer) allows. Either way it reads the rest of the
document.

**The table lists the repairs.** Where a row names another section, that section
holds the rule and says how strong it is. A row whose last cell says "this
section" is the rule itself: a consumer that reads the case **MUST** read it as
the row says. A value that a consumer does not know is not a broken one, and
has no row: [Vocabularies § Index](06-vocabularies.md#index) gives the fallback
of each vocabulary, units included.

| The document states | A consumer reads | Where it is stated |
|---|---|---|
| a member of the wrong JSON type, at any depth | the member as absent, unless a row below repairs it | this section |
| an element of `beans`, `recipes` or `tastings` that is not an object | the rest of the collection: the element is ignored and does not count | [Envelope § Fields](02-envelope.md#fields) |
| `milliliter` on a dose, a `yield` or an addition's `amount` | nothing derived from it, and no ratio | [Recipe § Water quantity](03-recipe.md#water-quantity) |
| one `id` on two elements of a collection | both elements, and each reference to that `id` as unresolved | [Envelope § Association (explicit reference)](02-envelope.md#association-explicit-reference) |
| `value` beside `min` or `max` | `value`, before the row for figures at 0 or below | this section |
| `water` or `ratio` beside `basis: "yield"` | neither of them | this section |
| a localization's `steps` of another length than the recipe's | none of that array: every step keeps the recipe's own wording | [Recipe § Localizations](03-recipe.md#localizations) |
| text shown to a person that is empty or whitespace alone | the text as absent | this section |
| a mass, a quantity of brew water or a pressure whose `value`, `min` or `max` is 0 or below | the quantity as absent: a step keeps its place without its `to_water`, and is not scheduled | [Recipe § Water quantity](03-recipe.md#water-quantity) |
| a number in a grind's `setting` | the number as text, as a plain decimal: `22` as `"22"`, `6.5` as `"6.5"` | [Recipe § Grind object](03-recipe.md#grind-object) |

The [repair vectors](https://github.com/coffeejson-org/coffeejson/blob/1.4/fixtures/repair/repair-vectors.json) pin these
readings for any consumer.

## Registry governance

The [open registries](06-vocabularies.md) (gear, varietal, addition type,
producer role) are curated data maintained beside this specification as plain
JSON (`registries/gear.json`, `registries/varietals.json`,
`registries/addition-types.json`, `registries/producer-roles.json`, each served
from the canonical host). These rules govern them:

- **Adding an entry is a data change, not a spec change.** A new gear slug, a
  varietal alias or a recommended token does **not** bump the `coffeejson`
  version. Producers and
  consumers that have not yet synced the registry fall back per the
  vocabulary's rule.
- **The gear registry is versioned by date.** `registries/gear.json` carries
  `version`, the date of its last change. A newer registry is a newer file: the
  `coffeejson` version and the schemas do not move with it.
- **Ids are stable.** A published slug never changes its meaning, and a
  removed slug is never used again. A label is display text and may change.
  The entry keeps its `id` and lists its earlier labels in `former_labels`,
  newest first. A correction for a misspelled or misnamed slug adds the right
  slug and keeps the old one as its alias. A per-variant
  slug folded into its family is removed. It does not become an alias
  of the family slug, because the family slug does not identify the variant
  ([Gear registry](06-vocabularies.md#gear-registry)). A published alias names
  one product. An alias that names more than one is removed. It does not
  move to another entry. A consumer treats a removed slug or alias as an unknown id.
- **Country codes are not curated here.** They track ISO 3166-1 directly.

If CoffeeJSON becomes a shared standard, extracting these registries into a
neutral, contribution-friendly repository is the natural first governance
step.

## Reporting a problem

Ambiguity in this specification is a bug. If two reasonable implementers
could read a sentence differently, that is worth an issue.
