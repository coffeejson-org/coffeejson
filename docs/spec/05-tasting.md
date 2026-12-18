# Tasting

A **Tasting** is how one brewed cup turned out: the outcome of following a
recipe, not the recipe itself. It is the third top-level entity of CoffeeJSON
v1.3, carried as an element of the `tastings` array in the [document
envelope](02-envelope.md) beside [Recipe](03-recipe.md) and
[Bean](04-bean.md).

For how a tasting points at its recipe and its coffee, see
[Envelope § Association (a tasting's recipe and coffee)](02-envelope.md#association-a-tastings-recipe-and-coffee).
For the collections a document needs beside `tastings`, see
[Envelope § Fields](02-envelope.md#fields).

```json
{
  "recipe_ref": "morning-v60",
  "rating": 4,
  "perceived": { "extraction": -0.2, "strength": 0.1 },
  "descriptors": ["blackberry", "floral"],
  "note": "best one this week",
  "measured": { "tds": 1.38 }
}
```

Every field is optional. A tasting carries no timestamp, no personal identity,
and no inventory state.

## Fields

| Field | Type | Req? | Notes |
| --- | --- | --- | --- |
| `id` | string | no | Document-local name for this tasting, so something outside the `tastings` array can say which one it means. Unique within `tastings`, compared exactly. See [Tasting `id`](#tasting-id). |
| `recipe_ref` | string | no | The [`id`](03-recipe.md#id) of a recipe in this document — the brew this cup came from. Exact, case-sensitive. An unresolved reference leaves the tasting unlinked; consumers **MUST NOT** fail. |
| `bean_ref` | string | no | The [`id`](04-bean.md#id) of a bean in this document — the coffee that was brewed. Same matching and failure rules. |
| `rating` | integer | no | 1–5, how much the drinker liked **this cup**. See [`rating`](#rating). |
| `perceived` | object | no | How the cup was perceived, on the two dial-in axes. See [Perceived](#perceived). |
| `descriptors` | array of string | no | What the drinker tasted, in the drinker's own words. Free strings, displayed verbatim — see [Flavor descriptors](06-vocabularies.md#flavor-descriptors) for the comparison rule. |
| `note` | string | no | The drinker's own words. Producers that treat notes as private **SHOULD** omit the field rather than emit an empty string. |
| `lang` | string (BCP-47) | no | Language of this tasting's human text (`note`, `descriptors`), as a well-formed BCP-47 tag. A hint only. See [Tasting `lang`](#tasting-lang). |
| `measured` | object | no | What an instrument read. See [Measured](#measured). |

## Impression and measurement are kept apart

`rating`, `perceived` and `descriptors` are **attributed opinion**. `measured`
is **measured fact**. They are never mixed, and a consumer **MUST NOT**
present one as the other.

The impression belongs to whoever produced the document. A `rating` is scoped
to one brew and is never comparable across producers.
[`generator`](02-envelope.md#generator) is optional and names software, not a
drinker: a consumer **MAY** show it as a courtesy and **MUST NOT** read it to
decide whose impression this is.

## Tasting `id`

A document-local name for one tasting, exactly as a recipe's
[`id`](03-recipe.md#id) is for one recipe. It is any non-empty string, unique
within the document's `tastings` array, compared **exactly and
case-sensitively**.

This specification never declares position authoritative for `tastings`, as it
does for [`steps`](03-recipe.md#step-object).

- **Optional, and worth emitting whenever a document carries more than one
  tasting.** A single tasting needs no id.
- **Producers SHOULD keep an id stable** across re-publication of the same
  cup.
- A validator **SHOULD** show a duplicate as a warning. A consumer that
  resolves a reference to a duplicated id **SHOULD** treat it as unresolved.

## Tasting `lang`

A tasting's `lang` has the same form and the same status as a recipe's
[`lang`](03-recipe.md#fields).

A tasting has **no `localizations`** counterpart. A producer with the same cup
described in two languages has two tastings, not one with an overlay.

## `rating`

An integer **1–5**.

**Importing from another scale.** A producer whose own rating runs on a
different system maps to the **nearest whole value in 1–5**. A 10-point score
halves and rounds. A half-star scale rounds away from zero. A three-tier
like/neutral/dislike takes 5, 3 and 1. Some scales **cannot** be mapped: an
unbounded score, or a scale with no "worse" and "better". Such a producer
**MUST** omit `rating` rather than emit a value that reads as a comparable
star count.

The field stays an integer.

## Perceived

Both axes run **-1 to 1** with `0` meaning "about right":

| Axis | -1 | 0 | +1 |
| --- | --- | --- | --- |
| `extraction` | sour, acidic, under-extracted | balanced | bitter, harsh, over-extracted |
| `strength` | weak, watery, thin | about right | strong, heavy, muddy |

`perceived.extraction` is not an extraction yield and **MUST NOT** be derived
from one or rendered as a percentage.

The **-1 to 1 bipolar scale is a property of these two dimensions, not of the
member**. A perceived intensity, such as body or sweetness, has no correct
middle, so it would carry its own scale. A consumer **MUST NOT** assume every
member of `perceived` runs -1 to 1.

## Measured

| Field | Type | Req? | Notes |
| --- | --- | --- | --- |
| `tds` | number | no | Total dissolved solids in the beverage, as a **percentage by mass**, as read by a refractometer. Greater than 0. |
| `yield` | [Measurement](03-recipe.md#measurement-object) (mass) | no | Beverage mass actually **weighed** out of this brew. A scale reading of this cup, not the recipe's target. See below. |

Filter coffee usually lands near 1.2–1.6 and espresso near 8–12. The schema
does not bound `tds` to those ranges. Concentrates and cold brew exceed them.

**Two beverage masses, and which one wins.** A recipe's
[`yield`](03-recipe.md#fields) is the mass the brew *aimed at*.
`measured.yield` is the mass that *came out*, weighed. A cup that landed at
258 g against a 262 g target is a 258 g cup, and only the tasting can say so.

**Extraction yield is not a field.** It is derived:

```
extraction yield % = (beverage mass × TDS %) ÷ dose
```

A consumer that computes it takes the beverage mass from **`measured.yield`
when the tasting carries one, and the recipe's [`yield`](03-recipe.md#fields)
otherwise**. The recipe's `yield` stands in only when `measured` has no `yield`
member. One that is there and that the consumer cannot use, such as 0 g or a
mass in an unknown unit, gives **no** number: the cup was weighed, and the
target is not what it weighed.

The dose is the recipe's [`coffee`](03-recipe.md#fields). A consumer that lacks
any of the three **MUST NOT** guess. Beverage mass and dose come to one mass
unit — grams — before they divide; an operand stated by volume, or in a unit
the consumer does not recognize, yields **no** number; and a window is reduced
only under [Recipe § Stated windows](03-recipe.md#stated-windows).

## Example

```json
{
  "coffeejson": "1.3",
  "recipes": [
    {
      "id": "morning-v60",
      "title": "Morning V60",
      "method": "pour_over",
      "coffee": { "value": 18, "unit": "gram" },
      "water": { "value": 300, "unit": "gram" },
      "yield": { "value": 262, "unit": "gram" }
    }
  ],
  "tastings": [
    {
      "recipe_ref": "morning-v60",
      "rating": 4,
      "perceived": { "extraction": -0.2 },
      "descriptors": ["blackberry", "floral"],
      "measured": { "tds": 1.38 }
    }
  ]
}
```

That cup: liked it, tasted slightly under-extracted, measured 1.38 % TDS. With
262 g of beverage from 18 g of coffee that works out to about 20.1 %
extraction yield.
