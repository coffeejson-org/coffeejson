# CoffeeJSON v1.4 — Overview

CoffeeJSON is a JSON document format for a coffee **brew** and the **coffee**
it was made from. A document travels between applications, languages, and
locales without loss. A recipe in a screenshot, a blog post, or one
app's private database is hard to use anywhere else.

This text is version **1.4.0** of the specification. A document declares
`"1.4"`, because the wire value carries the major and the minor only
([Envelope § `coffeejson`](02-envelope.md#coffeejson)). The format is early
([Versioning § What you can rely on today](07-versioning.md#what-you-can-rely-on-today)).
Reserved areas for future growth are named in
[Versioning § Reserved extensions](07-versioning.md#reserved-extensions).

## Scope

CoffeeJSON defines two co-equal top-level entities, and a third that evaluates
them. Each is carried as an array:

- **`recipes`** — the parameters of a brew: dose, water or beverage yield (by
  `basis`), ratio, temperature, grind, and an ordered sequence of steps. Each
  element is defined in [Recipe](03-recipe.md).
- **`beans`** — the identity of the coffee: origin, process, varietal, altitude,
  roast, and the roaster's tasting notes. Each element is defined in
  [Bean](04-bean.md).
- **`tastings`** — how a brewed cup turned out: the drinker's attributed
  impression and, kept separately, what an instrument read. Each element is
  defined in [Tasting](05-tasting.md).

[Envelope § Fields](02-envelope.md#fields) states which collections a document
carries. The [envelope](02-envelope.md) wraps the collections with a version marker.

A recipe pairs with its coffee by
[co-location](02-envelope.md#association-co-location) or by an
[explicit reference](02-envelope.md#association-explicit-reference).

CoffeeJSON does **not** define a transport. [Transport](transport.md)
describes recommended bindings, which are not part of the core data model.

## What CoffeeJSON is not

- **Not an inventory or journal format.** It carries a coffee's *identity*, a
  brew's *parameters* and a cup's *outcome*. It never carries personal or
  stateful data: no bag weight remaining, no "currently brewing" flag, no bag
  photo (see principle 4). A [Tasting](05-tasting.md) rates one brew on one
  occasion. A coffee itself is never rated.
- **Not a sensory-evaluation format.** A roaster's tasting notes are carried
  as *attributed claims* and a drinker's as *attributed opinion*. A structured
  cupping score is a [reserved extension](07-versioning.md#reserved-extensions).
- **Not a grinder-conversion engine.** The format never converts one grinder's
  scale to another's (see [Recipe § Grind](03-recipe.md)).

## Design principles

### How the data is modeled

1. **Fact, claim, and opinion are distinct.** Every piece of information is
   one of three tiers, and each tier is encoded differently:

   | Tier | What it is | Where it lives | Encoding |
   | --- | --- | --- | --- |
   | **Measured fact** | reproducible with a scale, a thermometer, and a timer | Recipe quantities, times, per-step `to_water`; a Tasting's `measured` | values with canonical [units](06-vocabularies.md#units) |
   | **Declared claim** | what the roaster states | Bean identity fields; the recipe's `recommended` | normalized to queryable forms (ISO country, meters, Agtron, ISO date) — claimed, never verified |
   | **Attributed opinion** | a sensory impression, a rating | `roaster_notes` and `description`; a Tasting's `rating`, `perceived`, `descriptors` | always attributed to its source; never asserted as bare fact |

   A descriptor is never promoted to a claim, and a consumer **MUST NOT** merge
   one source's descriptors with another's. A rating attaches to a cup
   ([Tasting](05-tasting.md)), never to a coffee. A field that is none of the
   three is personal state and does not belong in the format (principle 4).

2. **Locale-neutral on the wire, localized at the edges.** Everything
   enumerable travels as a stable, language-independent machine id: methods,
   processes, roast levels, countries, gear, varietals. Each consuming
   application renders its own localized display string from that id. Human free
   text, such as a title, travels as written with an optional `lang` hint.

3. **Canonical unit identifiers.** Measurement units travel as semantic,
   locale-neutral identifiers such as `gram` and `celsius`. They never travel
   as display symbols such as `g` or `°C`. Producers MUST emit these canonical
   identifiers, and consumers MUST localize display at the edges.

4. **Identity, not inventory.** The format carries a coffee's identity and a
   brew's parameters. Three kinds of thing stay out, and roasters publish all three:
   - **Personal and inventory state** — a bag's weight, a purchase date, a
     drinker's own rating. If a field only makes sense for *one owner at one
     moment*, it does not belong here.
   - **Commercial state** — price, green cost, lot size, stock status, cups per
     bag, a supplier-pay grade.
   - **Third-party judgments** — a cup score, a competition placement, a
     traceability grade. A scored cup evaluation is a separate entity, reserved in
     [Versioning § Reserved extensions](07-versioning.md#reserved-extensions).

   The test that decides all three: **would this still be true, and still
   about this coffee, a year from now in someone else's hands?**

### How the format is adopted and grown

5. **Portable and drop-in.** A document is *just JSON*: no backend and no
   account. A typical recipe is a few hundred bytes, small enough to travel
   inside a share URL, compressed or not ([transport](transport.md)).

6. **Incremental to adopt.** Implement a little or a lot. A small
   recipe is a title and two measurements. Everything richer is optional. An
   integration can deepen later without a rewrite of what came first.

7. **Extensible, never breaking.** The format grows *additively*
   ([Versioning § How the format changes](07-versioning.md#how-the-format-changes)).
   Every consumer follows the
   [forward-compatibility contract](#the-forward-compatibility-contract-summary).

8. **No lock-in.** The format is CC0 public domain
   ([README § License](https://github.com/coffeejson-org/coffeejson/blob/1.4/README.md#license)). The registries are open, and
   the ids are vendor-neutral.

9. **Minimal — resist overengineering and overgeneralization.** Model what is
   real, common, and verifiable. *Reserve the rest by name*
   ([Versioning § Reserved extensions](07-versioning.md#reserved-extensions))
   instead of half-building it. Refuse abstractions that would emit
   confidently-wrong data, such as a conversion between two grinders' scales.
   When in doubt, leave it out. An optional field can always be added later,
   but it can never be cleanly removed.

## Conformance language

The key words **MUST**, **MUST NOT**, **REQUIRED**, **SHALL**, **SHALL NOT**,
**SHOULD**, **SHOULD NOT**, **RECOMMENDED**, **MAY**, and **OPTIONAL** in this
specification are to be interpreted as described in
[RFC 2119](https://www.rfc-editor.org/rfc/rfc2119) and
[RFC 8174](https://www.rfc-editor.org/rfc/rfc8174). They carry their special
meaning only when in **ALL CAPITALS**.

Two roles are referenced throughout:

- A **producer** is software that emits CoffeeJSON documents.
- A **consumer** is software that reads them.

A single application is usually both. Requirements are stated against the role
they constrain. Where a requirement is unqualified, it applies to both.

### The forward-compatibility contract (summary)

- A consumer **MUST** ignore any object member it does not recognize, at any
  depth, and **MUST** continue processing the members it does recognize. An
  *element* of a collection that is not an object is ignored too
  ([Envelope § Fields](02-envelope.md#fields)).
- A consumer **MUST NOT** reject a document solely because it contains unknown
  members or unknown enumerated values. Unknown enumerated values are handled
  per each vocabulary's rule, usually by mapping to a defined `other` or
  fallback value (see [Vocabularies](06-vocabularies.md)).
- A consumer **MAY** reject a document whose **major** `coffeejson` version it
  does not support (see [Versioning](07-versioning.md)).

### Preservation on re-share

When an application emits a document that carries data it did not author, three
cases differ:

- **Round-trip:** the consumer re-emits a document it imported, with the
  carried data unedited (import → share on). The consumer **SHOULD preserve**
  members it did not recognize rather than strip them.
- **Editing:** the consumer changes some members of a document it imported and
  emits the result. It **SHOULD** keep every member it did not change, known or
  not, and replace only what was edited. A change to one step leaves the other
  steps as they arrived. The consumer removes, from each
  [localization](03-recipe.md#localizations), the wording of each member whose
  base text it changed, and keeps the rest. A localization's `steps` still has
  one entry for each step of the recipe, and an entry with no wording left is
  `{}`. `lang` stays.
- **Re-authoring:** the producer rebuilds a document from its own model, such
  as an edit form or an internal library. The producer **MAY drop** what it
  does not model, and **SHOULD disclose** that the re-emitted document is its
  own reduction of the original.

