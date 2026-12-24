# Document envelope

A CoffeeJSON document is a JSON object with a single version marker plus three
OPTIONAL array collections: `beans`, `recipes` and `tastings`. **At least one**
of `beans` or `recipes` must be present and non-empty.

This chapter is part of CoffeeJSON v1.4.

```json
{ "coffeejson": "1.4", "recipes": [ /* one or more Recipe */ ] }
```

```json
{ "coffeejson": "1.4", "beans": [ /* one or more Bean */ ] }
```

## Fields

| Field | Type | Req? | Notes |
| --- | --- | --- | --- |
| `coffeejson` | string | yes | The **schema version** of the format itself (semver). See below. |
| `beans` | array of Bean | cond.¹ | Zero or more [Bean](04-bean.md) objects. One element shares a single coffee; several form a catalog / lineup. Omit when empty. |
| `recipes` | array of Recipe | cond.¹ | Zero or more [Recipe](03-recipe.md) objects. One element is a share; several are a library export. Omit when empty. |
| `tastings` | array of Tasting | no | Zero or more [Tasting](05-tasting.md#fields) objects. Each rides with the recipe it evaluates. Omit when empty. |
| `generator` | object | no | The software that wrote this document: `{ "name": string, "version": string, "url": string (URI) }`, `name` required. Informational; consumers **MUST NOT** depend on it. |

¹ A document **MUST** contain **at least one** of `beans` or `recipes`, present
and **non-empty**. A document with neither, or with only empty arrays, is
invalid, and a consumer **SHOULD** reject it. There is no singular `bean` or
`recipe` key. A single coffee or recipe is an array of one element.

`tastings` does **not** satisfy that rule. A tasting evaluates something, so a
document that carries only tastings is invalid.

Every element of `beans`, `recipes` and `tastings` **MUST** be a JSON object. A
collection that holds anything else, such as `null`, a number, a string or a
nested array, is malformed. A consumer **MUST NOT** refuse a document over
such an element. It ignores the element, as it ignores a member of the wrong
JSON type ([Versioning § Repairs](07-versioning.md#repairs)), and reads the
rest of the document. An ignored element does not count. A collection left
with no object is empty, so a document whose `beans` and `recipes` are both
left empty is refused as an empty one, and
[co-location](#association-co-location) counts the beans that are read. A
consumer **SHOULD** tell its user that it left an entry out.

Each collection is always an array, because a shape that varies with the
number of elements makes every consumer branch before it can use the data.

### `coffeejson`

`coffeejson` names the version of the *specification* a document conforms to.

The value is a [semantic version](07-versioning.md) with a major and a minor
component only. A document that uses a member added in 1.1, such as `variant`
on the [Gear object](03-recipe.md#gear-object), declares `"1.1"`. A document
that uses only members an earlier minor defines can declare that minor or any
minor published since. A marker outside the MAJOR.MINOR form names no major,
and a consumer reports it as an unsupported version. A bare major (`"1"`), a
patch component (`"1.0.0"`) and a leading zero on the major (`"01.0"`) are such
markers. A consumer determines support by the **major** component:

- A consumer **MAY** reject a document whose major version it does not
  implement. It **SHOULD** show a clear "unsupported version" message rather
  than fail opaquely.
- A consumer **MUST** accept a document with the same major version and a
  newer minor version. The [forward-compatibility contract](01-overview.md)
  tells it to ignore what it does not recognize.

### `generator`

`generator` records the software that wrote this JSON. `name` is required.
`version` and `url` are optional, and `url` must be a well-formed URI. The
software can be an app, a hosted service, a build script, a command-line tool
or a language model.

```json
{
  "coffeejson": "1.4",
  "generator": { "name": "ExampleBrewApp", "version": "2.3.0", "url": "https://example.com/brewapp" },
  "recipes": [
    { "title": "Weekday V60", "coffee": { "value": 15, "unit": "gram" }, "water": { "value": 250, "unit": "gram" } }
  ]
}
```

`generator` is informational only. A consumer **MUST NOT** change how it imports
a document based on `generator`. A consumer **MAY** show it, for example as an
"Imported from …" marker.

Two Recipe fields name other sources.
[`author`](03-recipe.md#attribution-author-based_on) is who devised the recipe,
and [`based_on`](03-recipe.md#attribution-author-based_on) is where it was first
published. An app that exports another person's recipe is neither.

## Single vs. multiple recipes

- **One element** is the unit of *sharing*, as in a
  [share link](transport.md).
- **Several elements** are the unit of *export*: a library or a backup in one
  document.

A consumer **MUST** parse the `recipes` array whatever its length. It
**SHOULD** report how many recipes it found rather than fail silently.

## Single vs. multiple beans

- **One element** is the unit of *sharing*: a single coffee, on its own or
  paired with a brew.
- **Several elements** are the unit of *cataloging*: a roaster's current
  lineup, or an app's library of distinct coffees.

A **blend is still one Bean**, one element of `beans`, with an
[origin](04-bean.md#origin-object) of `type: "blend"`. A multi-element `beans`
array means several **distinct coffees**, never the components of one blend.

```json
{
  "coffeejson": "1.4",
  "beans": [
    { "name": "Nano Challa", "roaster": { "name": "Example Roastery" }, "process": ["washed"], "roast_level": "light_medium" }
  ]
}
```

## Association (co-location)

When `beans` holds **exactly one** element beside a non-empty `recipes` array,
every recipe without a [`bean_ref`](03-recipe.md#bean_ref) is **for that one
coffee**: the bag together with the way to brew it. This is the
**bag-to-brew** case. The association is by **co-location alone**, so no
identifier and no reference are needed (`beans.length == 1` is the trigger).

```json
{
  "coffeejson": "1.4",
  "beans": [
    {
      "name": "Nano Challa",
      "roaster": { "name": "Example Roastery" },
      "process": ["washed"],
      "roast_level": "light_medium"
    }
  ],
  "recipes": [
    {
      "title": "Roaster's V60",
      "method": "pour_over",
      "coffee": { "value": 15,  "unit": "gram" },
      "water":  { "value": 250, "unit": "gram" }
    }
  ]
}
```

That single bean can carry **several** recipes, all for that one coffee.

## Association (explicit reference)

When `beans` holds **two or more** elements beside `recipes`, which recipe
belongs to which coffee needs an explicit reference: an
[`id`](04-bean.md#id) on each referenced bean, and a
[`bean_ref`](03-recipe.md#bean_ref) on each recipe that belongs to a specific
coffee.

```json
{
  "coffeejson": "1.4",
  "beans": [
    { "id": "nano-challa", "name": "Nano Challa", "roaster": { "name": "Example Roastery" }, "process": ["washed"] },
    { "id": "las-brisas",  "name": "Las Brisas",  "roaster": { "name": "Example Roastery" }, "process": ["natural"] }
  ],
  "recipes": [
    { "title": "Nano Challa V60", "bean_ref": "nano-challa", "recommended": true,
      "method": "pour_over", "coffee": { "value": 15, "unit": "gram" }, "water": { "value": 250, "unit": "gram" } },
    { "title": "Las Brisas French Press", "bean_ref": "las-brisas",
      "method": "french_press", "coffee": { "value": 30, "unit": "gram" }, "water": { "value": 500, "unit": "gram" } }
  ]
}
```

For each recipe, association resolves by one rule: **an explicit reference
wins, and co-location covers the single-bean case**.

1. If the recipe carries `bean_ref`, it is associated with the bean whose `id`
   equals that value, an **exact, case-sensitive** string match. If no bean
   matches, the recipe is associated with **no** bean. An unresolved reference
   is never an error, and there is **no** fall-back to co-location, because an
   explicit reference wins even when broken. A validator **SHOULD** warn.
   Because the match is byte-exact, producers **MUST** emit `id` and
   `bean_ref` in Unicode **NFC** normalization form. The same visible string
   in two normalization forms would otherwise silently fail to link.
   Producers **SHOULD** emit all human-text strings in NFC.
2. Otherwise, if `beans` holds exactly one element, the recipe is associated
   with that bean by [co-location](#association-co-location).
3. Otherwise, the recipe is associated with no bean.

Every `id` present **MUST** be unique within its own collection: `beans`
([Bean § `id`](04-bean.md#id)), `recipes` or `tastings`. If several elements
share an id, the document is malformed. A consumer **MUST NOT** fail and
**SHOULD** treat references to that id as unresolved
([Versioning § Repairs](07-versioning.md#repairs)).

A producer that builds one document from several sources makes each `id` unique
within its collection. It renames a colliding `id` and every reference to it, or
omits an `id` that nothing refers to.

A multi-element `beans` array whose recipes carry no `bean_ref` remains a
**valid** document, and a consumer **MUST NOT** treat it as an error. It
imports the beans and recipes as independent entities and draws no links
between them.

## Association (a tasting's recipe and coffee)

A [Tasting](05-tasting.md#fields) points at what it evaluates. It resolves its
**recipe** and its **coffee** independently.

The recipe is resolved by `recipe_ref` alone: the recipe whose
[`id`](03-recipe.md#id) equals that value, an **exact, case-sensitive** match,
with the same [NFC requirement](#association-explicit-reference). An unresolved
`recipe_ref` leaves the tasting unlinked. A consumer **MUST NOT** fail, and
**SHOULD** warn. There is no positional fall-back. A tasting with no
`recipe_ref` names no recipe.

The coffee resolves by the rule the recipes use: **an explicit reference wins,
and co-location covers the single-bean case**.

1. If the tasting carries `bean_ref`, it is associated with the bean whose
   `id` equals that value, exactly and case-sensitively, **even when the
   referenced recipe names a different bean**.
2. Otherwise, if `beans` holds exactly one element, the tasting is associated
   with that bean by [co-location](#association-co-location).
3. Otherwise, the tasting is associated with no bean.

**A tasting's own `bean_ref` wins over its recipe's.** When the two disagree,
the document is not malformed, and a consumer **MUST NOT** report a conflict.
It is the ordinary case of *"I brewed your recipe with my coffee"*. A consumer
renders the tasting against the bean the *tasting* names, and leaves the
recipe's own association untouched.

```json
{
  "coffeejson": "1.4",
  "beans": [
    { "id": "nano-challa", "name": "Nano Challa", "roaster": { "name": "Example Roastery" } },
    { "id": "las-brisas",  "name": "Las Brisas",  "roaster": { "name": "Example Roastery" } }
  ],
  "recipes": [
    { "id": "roasters-v60", "title": "Roaster's V60", "bean_ref": "nano-challa",
      "method": "pour_over", "coffee": { "value": 15, "unit": "gram" }, "water": { "value": 250, "unit": "gram" } }
  ],
  "tastings": [
    { "recipe_ref": "roasters-v60", "bean_ref": "las-brisas", "rating": 4 }
  ]
}
```

That cup followed the Nano Challa recipe but was brewed with Las Brisas.

A duplicate `id` in any collection follows the rule in
[Association (explicit reference)](#association-explicit-reference).

## JSON text

A document is a single JSON text ([RFC
8259](https://www.rfc-editor.org/rfc/rfc8259)) encoded as UTF-8.

A producer **MUST NOT** write the same key twice in one object. What a
consumer reads from such a document is undefined: readers built on different
JSON parsers keep the first value or the last.

> **Known reader differences (informative).** Three inputs that RFC 8259
> leaves to the parser divide readers. A number too large to represent, such
> as `1e999`, a lone surrogate in a string, such as `"\ud800"`, and very deep
> nesting are refused by some readers and read with a changed or missing value
> by others. A producer **SHOULD NOT** write them.

## Minimal valid document

The smallest conformant document carries one bean, because every Bean field is
optional:

```json
{ "coffeejson": "1.4", "beans": [{}] }
```

A small recipe document carries one recipe with a title and two measurements:

```json
{
  "coffeejson": "1.4",
  "recipes": [
    {
      "title": "Everyday V60",
      "coffee": { "value": 15,  "unit": "gram" },
      "water":  { "value": 250, "unit": "gram" }
    }
  ]
}
```

Everything else in a Recipe is optional. See [Recipe](03-recipe.md) and
[`fixtures/valid/`](https://github.com/coffeejson-org/coffeejson/blob/1.4/fixtures/README.md#valid).
