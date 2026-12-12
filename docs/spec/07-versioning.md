# Versioning & conformance

This chapter is part of CoffeeJSON v1.3.

## What you can rely on today

The rules in this chapter govern the format, not its SDKs. A document's
`coffeejson` version says nothing about a package's API version.

| Surface | Status | What that means for you |
|---|---|---|
| The wire format (`coffeejson: "1.3"`) | **Early** | The shape is settled and validated against a fixture corpus. It changes only as [How the format changes](#how-the-format-changes) says. |
| The JSON Schema at its `$id` | **Stable address** | `https://coffeejson.org/schema/1.0` keeps resolving. Each 1.x release re-publishes it in place ([The published schema](#the-published-schema)). |
| `@coffeejson/core`, `@coffeejson/react`, `coffeejson-swift`, `coffeejson-python` | **Semver, versioned apart from the format** | Reference implementations that track the format. `@coffeejson/core` and `@coffeejson/react` release together on one number, and `coffeejson-swift` and `coffeejson-python` each on its own. A breaking API change is a major bump. A format change ships as a package release. Each package states its own coverage in its README. |

If you validate against the schema, pin a copy of it. The
[changelog](../../CHANGELOG.md) and the [versioned schema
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
  [changelog](../../CHANGELOG.md) lists each one under **Corrected**, with what
  a reader does with an old document. A correction never changes what a
  meaningful document means.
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

The [JSON Schema](../schema/coffeejson-1.0.schema.json) published at
`https://coffeejson.org/schema/1.0` is a **producer gate for the current
minor**. It rejects vocabulary values a newer minor may later define. Each
release **re-publishes the schema at that address**, and nothing changes there
between releases. The schema holds the union of that major line's values, so
release cadence bounds the gap a producer sees. It is **never an inbound import
gate**. A consumer MUST NOT reject a document because it fails schema validation on
vocabulary values introduced by a newer minor. The [fallback
rules](06-vocabularies.md) govern import.

An **authoring variant**
([`coffeejson-1.0.authoring.schema.json`](../schema/coffeejson-1.0.authoring.schema.json))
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
never by the version it declares. The version says which rules the document was
written under, and a document may declare a later minor than any member it uses
requires ([Envelope § `coffeejson`](02-envelope.md#coffeejson)).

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
- never depends on the informational `generator` field.

A consumer **MAY** also validate against the
[JSON Schema](../schema/coffeejson-1.0.schema.json), but the prose
specification is authoritative where the two differ.

Two more behaviors are RECOMMENDED. When a consumer re-emits a
document it did not author, it **SHOULD** preserve the members it did not
recognize
([Overview § Preservation on re-share](01-overview.md#preservation-on-re-share)).
A consumer that scans QR codes or accepts links **SHOULD** attempt payload
extraction on any host's URL, not only its own
([Transport § Accepting links from any host](../transport.md#accepting-links-from-any-host)).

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
