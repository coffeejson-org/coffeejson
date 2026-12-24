# Recipe

A **Recipe** describes the parameters of a brew. It is the primary entity of
CoffeeJSON v1.4. See [Envelope § Fields](02-envelope.md#fields) for how a
document carries it.

```json
{
  "title": "Sunday V60",
  "method": "pour_over",
  "brewer": { "id": "hario-v60", "brand": "Hario", "model": "V60", "label": "Hario V60" },
  "coffee": { "value": 15,  "unit": "gram" },
  "water":  { "value": 250, "unit": "gram" },
  "ratio": 16.7,
  "water_temp": { "value": 94, "unit": "celsius" },
  "grind": { "grinder": { "id": "comandante-c40", "label": "Comandante C40" }, "setting": "22 clicks" },
  "steps": [ /* … */ ],
  "finish_s": 150
}
```

## Fields

| Field | Type | Req? | Notes |
| --- | --- | --- | --- |
| `id` | string | no | Document-local name for this recipe, so one of several can be addressed. See [`id`](#id). |
| `title` | string | yes | Human text, as written by the author. Never empty, and never whitespace alone. A consumer **MUST NOT** refuse a document or skip a recipe over a title that is empty, blank or missing: it shows a placeholder of its own, in its user's language ([Repairs](07-versioning.md#repairs)). Language hinted by `lang`. |
| `description` | string | no | One- or two-sentence summary — the preview/snippet text. Distinct from `notes`. Human text — see `lang`. See [`description`](#description). |
| `method` | string (enum) | no | Brewing **technique** — see [`method` vocabulary](#method-vocabulary). Omit if unknown. |
| `basis` | string (enum) | no | Which quantity the recipe is stated in: `water` (default when absent — requires `water` or `ratio`) · `yield` (requires `yield`, forbids `water`/`ratio`). The structural switch; `method` stays descriptive. See [Espresso (dose : yield)](#espresso-dose--yield) and [Vocabularies § `basis`](06-vocabularies.md#basis). |
| `brewer` | [Gear](#gear-object) | no | The **device** (V60, Origami, AeroPress…). Omit if unknown. |
| `coffee` | [Measurement](#measurement-object) | yes | Coffee **dose** (mass). Recommended unit `gram`. |
| `water` | [Measurement](#measurement-object) | cond.¹ | The brew water: what is poured over the coffee or loaded with it, whether or not all of it reaches the cup. Water used to rinse the filter or preheat the brewer is not counted. Recommended unit `gram`. Present on a water-basis recipe (`basis:"water"`, or absent — the default); not on a yield-basis recipe. |
| `yield` | [Measurement](#measurement-object) | cond.¹ | Beverage mass **out**, meaningful for any method (distinct from input `water`). `yield` is what the brew produces, before any [additions](#additions) join it. A drink pressed to 78 g and then diluted has a `yield` of 78 g and a `water` addition. REQUIRED when `basis` is `yield`; optional otherwise. |
| `ratio` | number | cond.¹ | Water-to-coffee ratio (dimensionless, for example `16.7`). See [Ratio](#ratio). |
| `water_temp` | [Measurement](#measurement-object) | no | Brew-water temperature. Recommended unit `celsius`. |
| `grind` | [Grind](#grind-object) | no | Structured grind specification. |
| `pressure` | [Measurement](#measurement-object) | no | Nominal peak brew pressure. Recommended unit `bar`. See [Espresso](#espresso-dose--yield). |
| `preinfusion_s` | number | no | Seconds of low-pressure pre-wetting before full pressure. |
| `basket` | [Gear](#gear-object) | no | The filter **basket** (espresso) — for example an 18 g precision basket. |
| `filter` | [Filter](#filter-object) | no | The brew filter — what the water passes through. See [Filter](#filter-object). |
| `steps` | array of [Step](#step-object) | no | Ordered, typed brew steps. Omit or empty for a recipe with no step guide. |
| `finish_s` | number | no | Seconds from start to the cue to draw down / remove the brewer — for `espresso`, the target **shot time**. |
| `finish_window_s` | object | no | `{ min?, max? }` — the same moment as `finish_s`, as the window the source prints, in seconds from start. For `espresso`, the shot time as a window. See [Finish window](#finish-window). |
| `lang` | string (BCP-47) | no | Language of the human text fields (`title`, custom labels), as a well-formed BCP-47 tag — `en`, `en-US`, `zh-Hant-TW`; hyphen-separated, so `en_US` is **invalid**. A hint only. |
| `author` | [Party](#party-object) | no | Who authored this recipe — a person or organization. See [Attribution](#attribution-author-based_on). |
| `based_on` | string (URI) | no | Where this recipe was originally published, for a transcribed recipe. See [Attribution](#attribution-author-based_on). |
| `images` | array of string (URI) | no | Image URLs for the recipe/brew. Always an array; omit or empty when none. See [Images & publication date](#images--publication-date). |
| `date_published` | string (ISO 8601 date) | no | When this recipe was first published. See [Images & publication date](#images--publication-date). |
| `bean_ref` | string | no | The [`id`](04-bean.md#id) of the bean in this document that this recipe is for. See [`bean_ref`](#bean_ref). |
| `recommended` | boolean | no | `true` marks this recipe as the producer's recommended brew. Omit rather than emit `false`. See [`recommended`](#recommended). |
| `notes` | string | no | Free-text prose about the whole recipe (character, tips, troubleshooting). Human text — see `lang`. See [`notes`](#notes). |
| `additions` | array of [Addition](#addition-object) | no | Liquids added beyond the brew `water` — ice, milk, sugar, syrup, and more. See [Additions](#additions). |
| `localizations` | object | no | The publisher's own translations of this recipe's human text, keyed by BCP-47 tag. Requires `lang`. See [Localizations](#localizations). |

¹ The stated brew quantity switches with `basis`. See [Espresso (dose :
yield)](#espresso-dose--yield). A water-basis recipe (`basis:"water"`, or
absent, the default) REQUIRES **`water` or `ratio`**, and MAY add `yield`.

`coffee` is required, so `water` and `ratio` each fix the other. Many sources
print a dose and a ratio and no total. A consumer that needs the total when
only `ratio` is stated derives it as `coffee × ratio`. A producer that knows
both SHOULD state both.

**Brew start** is the moment water first meets the coffee. `at_s`, `finish_s`
and `finish_window_s` count from it. For espresso it is the start of the pump, so
`finish_s` and both ends of `finish_window_s` include `preinfusion_s`. A producer
whose source times the shot from full pressure writes the sum.

The coffee's *identity* lives in the [Bean](04-bean.md), never in the recipe.

### Ratio

`ratio` is water ÷ coffee by mass, as a bare dimensionless number. Brew water
stated by volume counts at its nominal mass, 1 g to the milliliter
([Water quantity](#water-quantity)).

- If `ratio` is omitted, a consumer computes it from `water` / `coffee`. Both
  operands come to one mass unit — grams — before they divide, so 15 g of
  coffee to 8 oz of water is 1:15.1 and never 1:0.5, and 15 g of coffee to
  225 mL of water is 1:15. An operand in a unit the consumer does not
  recognize yields **no** ratio. So does a dose or a `yield` by volume, since
  the nominal conversion is for brew water alone. A window is reduced only
  under [Stated windows](#stated-windows).
- If `ratio` is present but inconsistent with `coffee` and `water`, a consumer
  **SHOULD** prefer the explicit `coffee` / `water` measurements and **MAY**
  recompute `ratio`. The measurements are authoritative.
- **A `ratio` beside `water` by volume is read as one beside a mass.** A
  guide that prints 15 g of coffee, 225 mL of water and 1:15 states a ratio,
  and its producer emits it. A consumer holds it to the rule above: the
  measurements are authoritative, by volume as by mass.
- **It is often what couples two windows.** A French press guide can state
  25–45 g of coffee to 375–675 g of water, because the recipe scales with the
  press. When both are [windows](#stated-windows), the single ratio of 15
  holds across the range. `ratio` is the only field that says so. Emit it.

### Scaling

A consumer that lets the user brew a recipe at a different batch size
**SHOULD** scale by multiplying each of these by one factor: `coffee`, `water`
(or `yield`), each addition's `amount`, and each step's cumulative `to_water`.
Water stated by volume scales as a mass does, and stays in `milliliter`.
`ratio` is the quotient of two of them, so it stays invariant. Nothing else
scales. The
format defines no rule for timings (`at_s`, `action_duration_s`, `finish_s`,
`finish_window_s`), `water_temp`, `grind`, or `pressure`. A consumer that re-times a scaled brew
applies its own brewing model. It **MUST NOT** present the result as the
author's schedule. A scaled document is a re-authored one. Emit the scaled
quantities as ordinary values, each in the unit it was stated in.

### Finish window

Many sources print the whole brew's time as a window: a shot of 25–30 seconds, a
pour-over that drains between 2:00 and 2:30, a cold brew of 12 to 24 hours.
`finish_window_s` carries the window as printed. It is the same moment as
`finish_s`, stated as a window:

```json
"finish_window_s": { "min": 25, "max": 30 }
```

Both bounds are seconds from [brew start](#fields), and at least one **MUST** be
present. One bound is a whole statement: "no longer than 3:00" is
`{ "max": 180 }`.

- **The window is the source's statement.** A producer whose source prints one
  time writes `finish_s`. One whose source prints a window writes
  `finish_window_s`, and **MUST NOT** write a midpoint as `finish_s`. It writes
  both only where the source prints both.
- A consumer shows the window as a window. A timer that needs one end runs to
  `finish_s` where it is stated. Otherwise it runs to the window's `max`, or to
  `min` where the source states no `max`: a brew printed as 2:00 to 2:30 is not
  over at 2:00. It never shows that end as the author's one time
  ([Stated windows](#stated-windows)).
- A validator **SHOULD** warn when `finish_s` lies outside the window. The usual
  cause is an edit to one of the two.

It is the time of the whole brew. A window on one step, such as "bloom 30 to 40
seconds", belongs in that step's `instruction`.

### Espresso (dose : yield)

`basis: "yield"` switches the recipe's stated brew quantity. An espresso recipe
sets it, because espresso states what lands **in the cup**.

- `coffee` remains the **dose** in, and `yield` is **REQUIRED**: the beverage
  mass out, for example 19 g in → 47 g out.
- `water` and `ratio` **MUST NOT** be present. They would misdescribe a shot,
  and the [schema](../schema/coffeejson-1.0.schema.json) rejects them.
- A consumer shows the espresso ratio as **dose : beverage**, derived from the
  measurements. 19 g → 47 g reads as 1 : 2.5 (`yield ÷ coffee`).
- `pressure`, `preinfusion_s`, and `basket` complete the shot's parameters. The
  espresso *machine* is the recipe's `brewer`, as usual.
- The espresso step kinds are `distribute` (WDT), `tamp`, and `pull`. The
  shot's numbers live at the recipe level. A `pull` step carries instructions,
  never measurements.

```json
{
  "coffeejson": "1.4",
  "recipes": [
    {
      "title": "Roaster's espresso",
      "method": "espresso",
      "basis": "yield",
      "coffee": { "value": 19, "unit": "gram" },
      "yield":  { "value": 47, "unit": "gram" },
      "water_temp": { "value": 93, "unit": "celsius" },
      "pressure": { "value": 9, "unit": "bar" },
      "preinfusion_s": 3.5,
      "finish_s": 26.5,
      "steps": [
        { "kind": "distribute", "instruction": "WDT, level the bed" },
        { "kind": "tamp" },
        { "kind": "pull", "instruction": "line pressure to 3.5 s, then 9 bar" }
      ]
    }
  ]
}
```

For every **water-basis** recipe (the default) the model is unchanged. `water`
is required, and `yield` MAY also state the beverage mass out.

Multi-phase pressure / flow **profiles** are not modeled. See [Versioning §
Reserved extensions](07-versioning.md#reserved-extensions). A producer
describes phases in step `instruction` text.

### Localizations

A document is written in one language, named by [`lang`](#fields). Some
publishers write in two. `localizations` carries those, keyed by BCP-47 tag:

```json
{
  "title": "4:6メソッド",
  "lang": "ja",
  "coffee": { "value": 20,  "unit": "gram" },
  "water":  { "value": 300, "unit": "gram" },
  "steps": [
    { "at_s": 0,  "to_water": { "value": 60,  "unit": "gram" }, "instruction": "1投目 — 甘さを決める" },
    { "at_s": 90, "to_water": { "value": 300, "unit": "gram" }, "instruction": "2投目 — 濃度を決める" }
  ],
  "localizations": {
    "en": {
      "title": "4:6 Method",
      "steps": [
        { "instruction": "first pour — sets sweetness" },
        { "instruction": "second pour — sets strength" }
      ]
    }
  }
}
```

**Only wording varies.** A localization carries `title`, `description`,
`notes`, and per-step `instruction` / `label`, and nothing else. Every
quantity, unit, enum, piece of gear, and reference belongs to the recipe itself
and is the same in every language. The [authoring
schema](../schema/coffeejson-1.0.authoring.schema.json) rejects any other
member. A localized `title` displays in place of the recipe's, so it follows
the same rule: never empty, and never whitespace alone. A consumer that meets
a blank one **MUST** read it as absent, so the recipe's own `title` shows
([Repairs](07-versioning.md#repairs)).

A consumer takes every quantity from the recipe's own members, never from
localized text. When a publisher's two languages state different figures, the
recipe's members follow the language `lang` names, and each localization carries
its wording as published.

**`lang` is required when `localizations` is present.** The schema enforces
this.

**Step wording is positional.** Entry *i* of a localization's `steps`
translates step *i*. An empty object `{}` leaves that step untranslated, which
is how a publisher who translated two of four steps says so. The array **MUST**
be the same length as the base `steps`. On any other length a consumer **MUST**
ignore the whole array rather than pair an instruction with the wrong pour
([Repairs](07-versioning.md#repairs)). A validator **SHOULD** warn, unless the
array is empty: an empty one words no step, and the authoring schema rejects
it. The schema does not check the length.

**Only the publisher's own translation belongs here.** A consumer or
transcriber that translates text itself is *authoring*. An application can
translate for display. It must not write the result back into `localizations`
and re-share it.

**Matching.** A consumer that chooses a locale **SHOULD** use BCP-47 lookup
([RFC 4647](https://www.rfc-editor.org/rfc/rfc4647) §3.4) rather than exact
string equality. Then a request for `en-US` is satisfied by an `en` overlay.
With no match it renders the base fields.

### Attribution (`author`, `based_on`)

`author` credits **who devised the recipe**: a person or organization, in the
[Party](#party-object) shape (`{ name, url? }`). Attribution must survive a
re-share.

`based_on` cites **where the recipe was originally published**: a URL, for a
recipe transcribed from a roaster's brew guide, a competition write-up, or a
video.

Three provenance surfaces answer three different questions, and none stands in
for another. They are `author`, `based_on`, and the envelope's
[`generator`](02-envelope.md#generator), which is *what software wrote this
file*, informational only. The first two vary from recipe to recipe, so they
live on the Recipe. `generator` cannot vary within a document, so it lives on
the envelope.

### Images & publication date

`images` carries **absolute image URLs** for the recipe: the resulting brew,
the method in progress. A consumer can render, proxy, or ignore them.

`date_published` is the ISO 8601 calendar date the recipe was **first
published**.

Together these map to schema.org `image` and `datePublished`. With the
recipe's name, they are the properties search-engine rich results require.

```json
{
  "coffeejson": "1.4",
  "recipes": [
    {
      "title": "4:6 Method",
      "method": "pour_over",
      "coffee": { "value": 20, "unit": "gram" },
      "water": { "value": 300, "unit": "gram" },
      "author": { "name": "Tetsu Kasuya", "url": "https://en.philocoffea.com" },
      "based_on": "https://en.philocoffea.com/blogs/blog/coffee-brewing-method"
    }
  ]
}
```

- **Distinct from `author.url`.** `author.url` is the author's own page.
  `based_on` is the specific place *this recipe* was published.
- **Licensing is not a per-recipe field.**
- For structured-data consumers: `author` maps to schema.org's
  [`author`](https://schema.org/author) (`Person` or `Organization`), and
  `based_on` maps to schema.org's [`isBasedOn`](https://schema.org/isBasedOn).

### `id`

`id` is a **document-local name for one recipe**, so that something outside
the `recipes` array can say *which* one it means. It is the recipe-side
counterpart to a bean's [`id`](04-bean.md#id): any non-empty string, unique
within the document's `recipes` array, compared **exactly and
case-sensitively**. It is never a global identifier, an account, or an
inventory key.

**Array position is not an identity.** If a publication is re-published with
its recipes reordered, or with one added in the middle, a share link that named
a recipe by its position silently names a different one.

- **Optional, and worth emitting whenever a document carries more than one
  recipe.** A single-recipe document needs no id.
- **Producers SHOULD keep an id stable across re-publication** of the same
  recipe.
- Uniqueness is a semantic rule JSON Schema cannot express. A validator SHOULD
  show a duplicate as a warning. For a reference to a duplicate, see [Envelope
  § Association](02-envelope.md#association-explicit-reference).

### `bean_ref`

`bean_ref` names the coffee this recipe is for. It is a document-local
reference, never a global identifier, an account, or an inventory key. See
[Envelope § Association (explicit
reference)](02-envelope.md#association-explicit-reference).

### `recommended`

`recommended: true` marks this recipe as the producer's suggested starting
point. On a bag, it is *the roaster's recommended way to brew that coffee*.
Several recipes MAY carry it, for example one per method: the recommended V60
**and** the recommended AeroPress.

- It is a **declared claim** ([Overview, principle
  1](01-overview.md#how-the-data-is-modeled)), never a quality assertion about
  the recipe.
- Absent and `false` are equivalent. Both mean *no statement*. A producer
  **SHOULD** omit the field rather than emit `false`.

### `description`

`description` is the recipe's **one- or two-sentence summary**: what it is and
why you would brew it ("A relaxed weekend pour-over — bright, sweet, and
forgiving."). It is the preview a directory, share card, or search snippet
shows (schema.org `Recipe.description`).

The recipe carries four human-text surfaces, and each has one job. `title`
**names** it. `description` **summarizes** it. [`notes`](#notes) carries
**long-form guidance** (character, tips, troubleshooting). Each step's
`instruction` says **what to do right now**. Text that answers "should I brew
this?" belongs in `description`. Text that answers "how do I get it right?"
belongs in `notes`.

### `notes`

`notes` is free-text prose about the recipe as a whole: its character, tips, or
troubleshooting ("bright and tea-like; if it tastes sour, grind finer or nudge
the water hotter").

It is human text. A consumer shows it verbatim and **MUST NOT** parse it for
data. Structured parameters always belong in their own fields, never mined from
`notes`.

### Additions

`additions` lists liquids that join the beverage **beyond the brew `water`**:
ice for flash-brew, milk or a sweetener stirred into a finished drink, bypass
water for an americano-style dilution. Each entry is an
[Addition](#addition-object).

The motivating v1.0 case is **ice**, for Japanese-style *flash brew*: hot
coffee brewed directly onto ice, which chills it at once and melts into the
cup.

#### An addition without a quantity

`amount` is **optional**. Some sources list ice without a mass. If `amount`
were required, a document could not record that ice, and nothing would mark the
recipe **iced**.

```json
"additions": [{ "type": "ice", "note": "listed without a quantity" }]
```

This is the opposite call from `water`, where the requirement is load-bearing.
A water-basis recipe with no water states nothing useful. A consumer renders
the addition and its `note`, and shows no mass.

```json
{
  "coffeejson": "1.4",
  "recipes": [
    {
      "title": "Tetsu Kasuya 4:6 Iced",
      "method": "pour_over",
      "coffee": { "value": 20, "unit": "gram" },
      "water":  { "value": 150, "unit": "gram" },
      "ratio": 7.5,
      "water_temp": { "value": 90, "unit": "celsius" },
      "additions": [
        { "type": "ice", "amount": { "value": 80, "unit": "gram" } }
      ],
      "steps": [
        { "at_s": 0,   "to_water": { "value": 30,  "unit": "gram" } },
        { "at_s": 40,  "to_water": { "value": 60,  "unit": "gram" } },
        { "at_s": 70,  "to_water": { "value": 90,  "unit": "gram" } },
        { "at_s": 100, "to_water": { "value": 120, "unit": "gram" } },
        { "at_s": 130, "to_water": { "value": 150, "unit": "gram" } }
      ],
      "finish_s": 180,
      "notes": "Flash brew: brew hot over 80 g ice so the coffee chills instantly and keeps its aromatics. Half the water of the hot 4:6; the ice melts to dilute. First pour trades sweetness (less) for brightness (more)."
    }
  ]
}
```

- **The presence of an `ice` addition marks the recipe as iced.** There is no
  separate `iced` flag. No other `type` carries a defined structural effect.
  `milk`, `sugar`, `syrup`, `water` (bypass), and `cream` are informational,
  shown but not acted on.
- **`water` and `ratio` describe the brew, not the finished drink.** `water`
  is the brew water alone (150 g above), as [Fields](#fields) defines it.
  `ratio` stays `water / coffee` (7.5), the *concentrate* ratio. A consumer MAY
  compute the effective dilution as `(water + Σ addition amounts) / coffee`
  (≈ 11.5 above) for display. The format does not store it.
- **Additions are independent of `basis`.** An iced pour-over is a water-basis
  recipe (`water`) plus `additions`. Additions never require or forbid
  `water` / `yield` / `ratio`.
- A consumer that does not model additions **MUST NOT** fail. It ignores the
  field and, without ice, presents a stronger, un-chilled brew. Iced behavior
  is best-effort, never required.
- A consumer that does model additions but meets a `type` it does not recognize
  **MUST** still show `amount` (and `temperature` / `note` if present) rather
  than drop the entry.

---

## Measurement object

A quantity with an explicit unit. Used for `coffee`, `water`, `yield`,
`water_temp`, `pressure`, and an addition's `amount` / `temperature`. Bean
altitude uses the same unit-identifier principle with a range-capable
[Altitude](04-bean.md#altitude-object) object.

**When a quantity is a Measurement, and when it is a bare number.** A quantity
travels as a `{value, unit}` Measurement when producers state it in different
units (mass, temperature, pressure, length), because the unit choice is real
information. A quantity with a single canonical unit travels as a **bare number
whose name carries the unit**. Durations are seconds (`at_s`, `finish_s`,
`preinfusion_s`, `action_duration_s`, and both bounds of `finish_window_s`). Approximate particle size is microns
(`microns_approx`). `ratio` is dimensionless.

```json
{ "value": 250, "unit": "gram" }
```

```json
{ "min": 18.5, "max": 19, "unit": "gram" }
```

| Field | Type | Req? | Notes |
| --- | --- | --- | --- |
| `value` | number | one of | A single stated magnitude. |
| `min` | number | one of | Lower bound, when the source states a window. |
| `max` | number | one of | Upper bound, when the source states a window. |
| `unit` | string | yes | Mass: `gram`, `ounce`. Volume (brew `water` and a step's `to_water` only): `milliliter`. Temperature: `celsius`, `fahrenheit`. Pressure: `bar`. See [Water quantity](#water-quantity). |

A Measurement **MUST** carry `unit` and at least one of `value`, `min`, or
`max`.

### Stated windows

Sources often publish a window, such as a brew temperature of 92–94 °C. The
format carries it as stated.

- **State the window or the point, never both.** A Measurement that carries
  `value` beside `min`/`max` is contradictory. Producers **MUST NOT** emit it,
  and **the schema rejects it**. The one contradiction the schema cannot
  express is `min` greater than `max`. Validators **SHOULD** warn on that.
- **One-sided windows are legal.** `{ "min": 25, "unit": "gram" }` says "at
  least 25 g" and nothing about an upper bound, which is what some sources
  state.
- **A consumer that needs a single number derives one and says so.** It can
  take the midpoint for display, or `min` for a schedule of pours. The end of
  the brew is the exception: a timer runs to the `max` of its [finish
  window](#finish-window). A consumer **MUST NOT** present a derived point as
  the author's number.
- **`ratio` is unaffected.** It remains a bare number. See [Ratio](#ratio).
- **One duration takes a window, in a member of its own.** The whole brew's time
  as a window is [`finish_window_s`](#finish-window). `at_s`, `finish_s`,
  `preinfusion_s` and `action_duration_s` are bare numbers by design (see above),
  and a published window on one of those belongs in `notes` or the step's
  `instruction`.

### Water quantity

Publishers state brew water **either by mass or by volume**. A guide that
prints `お湯 92℃ 225cc` beside a dose in grams is ordinary. So [`water`](#fields)
and a step's [`to_water`](#step-object) accept `milliliter` in addition to
`gram` and `ounce`. For ounces, see [Units](06-vocabularies.md#units).
Everything else stays a mass: a dose, a beverage `yield`, an addition's
`amount`. A volume that a source prints as the size of a cup or a serving is
beverage, so a producer does not write it as `water`.

```json
{ "value": 225, "unit": "milliliter" }
```

**For brew water, 1 mL counts as 1 g.** This is the format's nominal
conversion. It is a convention and not a measurement: water is less dense when
hot, and 225 mL at 92 °C weighs about 217 g. The convention is the right one
for interchange. A recipe printed as 225 cc is brewed by pouring to 225 on a
scale, and two readers of one file must show one figure, which a density model
of each reader's own does not give.

**The file keeps the unit its source stated.** A producer emits `milliliter`
for a volume and never rewrites it as `gram`, and a consumer that re-shares or
[scales](#scaling) a document keeps the unit. The conversion is for reading.

**A consumer that needs a mass uses the nominal one.** For brew water by
volume it **MUST** take that mass and no other. It computes a
[ratio](#ratio) from a volume as from a mass. It compares a volume
with a mass on one scale, so a `to_water` of 150 mL lies below a `water` of
225 g, and the pour from a target of 45 g to one of 225 mL is 180 mL. A window
converts bound by bound, so 200–250 mL counts as 200–250 g, and it is reduced
to one number only under [Stated windows](#stated-windows).

**The number is the author's.** A consumer shows `225 mL`, or `225 g` where it
works in grams, as a timer on a scale does. It marks neither as converted or
as an estimate, and a ratio computed from a volume is marked only where one
computed from a mass would be.

**A consumer's own density model gives an estimate of its own.** A consumer
**MAY** estimate what the water weighs at the brew temperature, for a purpose
of its own. It shows that estimate as its own (`≈ 217 g`), beside the nominal
figure and never in its place. It **MUST NOT** use it for the ratio, for
scaling, or for a comparison above.

**The conversion reaches `water` and `to_water`, and nothing else.** A dose is
ground coffee, a `yield` is beverage and an addition can be milk, syrup or
ice. Each stays a mass, `milliliter` on one is a unit the schema rejects, and
a consumer that meets one there derives nothing from it
([Repairs](07-versioning.md#repairs)).

Three rules hold for every Measurement:

- Consumers **MUST NOT** show the wire `unit` string directly. They render
  localized labels.
- If a consumer does not recognize the `unit`, it **MUST** treat the
  measurement as absent. It **MUST NOT** guess.
- A Measurement's `value` is **strictly positive** for mass and pressure. A
  zero-gram dose or a zero-bar pressure states nothing, and the schema rejects
  it. Temperatures can be zero or below, and a zero-second `at_s` offset is
  real data.

**A mass, a quantity of brew water or a pressure at or below 0 reads as
absent.** Where the `value`, `min` or `max` of one is 0 or below, a consumer
**MUST** read the whole quantity as if the document stated none: a window from
0 to 50 g is not "up to 50 g". A `value` beside `min` or `max` is read alone
before this rule applies, so a bound beside it does not count. A step whose
`to_water` is such a quantity keeps its place and its other members, and is not
scheduled ([Repairs](07-versioning.md#repairs)). A temperature and an altitude
can be 0 or below, and are read as written.

The full unit vocabulary, including conversion factors, is in
[Vocabularies § Units](06-vocabularies.md#units).

---

## Filter object

What the water passes through on its way out of the bed. Paper retains oils and
fines, metal lets them through, and cloth sits between.

```json
{ "material": "paper", "label": "Chemex bonded — 3-ply on one side" }
```

| Field | Type | Req? | Notes |
| --- | --- | --- | --- |
| `material` | string (enum) | yes | `paper` · `metal` · `cloth` · `other`. Unknown → `other`. See [Vocabularies § Filter material](06-vocabularies.md#filter-material). |
| `label` | string | no | The filter as the source names it, when that says more than the material. Human text; language hinted by `lang`. |

`material` is the queryable, portable part. `label` carries what the enum
flattens: a product (`"V60-02"`), a form (a tea bag), or the brewer's own part
(a plunger mesh). The specific product is usually implied by the `brewer`,
which is why the label is free text rather than a registry.

Three things that look like filter data and are not:

- **Rinsing** is a [step](#step-object), not a property of the filter. It is a
  `prep` step with an instruction, where a guide can say what to do with the
  rinse water.
- **A negation** ("this brewer doesn't use a paper filter, so the cup is rich
  with oils") is prose for [`notes`](#notes). State the filter positively, for
  example the metal one in a French press, and let the prose keep the *why*.
- **A choice** ("either paper or mesh") is a guide that describes a family
  rather than one brew. Omit `filter` and say so in `notes`. A recipe states
  the filter it calls for, not the options.

## Gear object

One shape for any piece of equipment: a grinder, a brewer, or a basket.

```json
{ "id": "hario-v60", "variant": "02" }
{ "id": "custom", "brand": "Modbar", "model": "AV", "label": "Modbar AV" }
```

| Field | Type | Req? | Notes |
| --- | --- | --- | --- |
| `id` | string | yes | Canonical registry slug — lowercase kebab-case, schema-enforced — or the literal `"custom"` for off-registry gear. This is the field other apps match on (byte-exact), which is why the grammar is strict: a mis-cased id would validate yet match nothing. |
| `brand` | string | no | Normalized brand, for example `Hario`. |
| `model` | string | no | Normalized model, for example `V60`. |
| `variant` | string | no | The maker's own variant designation for this instance, as printed — a size (`02`, `185`, `MDN-41`), a material (`ceramic`), a generation (`Gen 2`). Free text, never an enum: the varying axis differs per family, so no closed list fits the next one. Same call `grind.setting` makes. |
| `label` | string | no | The name to display. Required when `id` is `"custom"`, never empty there, and never whitespace alone, since there is no registry entry to localize. The schema enforces all three. Beside a registry `id` a producer **SHOULD** write it as well (below). |

Consumer behavior:

- For a **known** `id`, a consumer **SHOULD** prefer its own localized label
  over the producer's `label`, and **SHOULD** render `variant` beside it, since
  the registry cannot supply it.
- With a known `id`, a producer **SHOULD** omit `brand` and `model`: the
  registry is authoritative for both.
- With a known `id`, a producer **SHOULD** write `label` too: the name its
  source gives the thing, or else the registry entry's `label`. A consumer
  whose copy of the registry lacks the `id`, or that holds none, then still
  shows a name.
- For `id: "custom"`, a consumer shows the producer's `label` verbatim, and
  **SHOULD** render `variant` beside it when the label does not already name
  it. A document that states no label, or a blank one, breaks the rule above: the
  consumer shows `brand` and `model`, and no name when it has neither
  ([Repairs](07-versioning.md#repairs)).
- A blank `label`, `brand`, `model` or `variant` reads as absent
  ([Repairs](07-versioning.md#repairs)).
- For an unknown (non-`"custom"`) `id`, a consumer falls back to `label`, then
  to `brand` / `model`, then to the `id` itself. It **SHOULD** render `variant`
  beside a stated `label` that does not already name it, and **MUST NOT** fail
  on an unrecognized `id`.

A consumer matches gear on `id` alone, stores the document's own text beside
it, and picks a name when it displays one ([Vocabularies § Gear
registry](06-vocabularies.md#gear-registry), which also lists the known slugs).

---

## `method` vocabulary

`method` is the brewing **technique**, distinct from the `brewer` **device**. A
V60 (device) is used with a `pour_over` (technique). An AeroPress (device) can
be used `immersion` or `pour_over`.

A consumer that meets an unrecognized value **MUST** treat it as `other`. New
methods can be added in a minor version. The full table is in [Vocabularies §
method](06-vocabularies.md#method).

**A producer that writes an espresso recipe sets `basis: "yield"`.** `method`
never sets it. A consumer reads the basis from `basis`, never from `method`, so
a recipe with `method: "espresso"` and no `basis` is a water-basis recipe, and
its `ratio` is water to coffee. A validator **SHOULD** warn on `method:
"espresso"` without `basis: "yield"`. See [Espresso (dose :
yield)](#espresso-dose--yield) and [Vocabularies §
`basis`](06-vocabularies.md#basis).

---

## Grind object

`setting`, `microns_approx`, and `size` are **three views of one target grind**
at different precisions and portabilities. A consumer shows the most specific
axis it understands: `setting` when the reader has the sender's grinder, else
`microns_approx`, else `size`. It need not reconcile them.

```json
{
  "grinder": { "id": "comandante-c40", "brand": "Comandante", "model": "C40", "label": "Comandante C40" },
  "setting": "22 clicks",
  "microns_approx": 700,
  "size": "medium_fine"
}
```

| Field | Type | Req? | Notes |
| --- | --- | --- | --- |
| `grinder` | [Gear](#gear-object) | no | The grinder used. |
| `setting` | string | no | The setting **as expressed on that grinder** ("22 clicks", "6.5", "stepless 1.4 turns"). Free text. |
| `microns_approx` | number | no | Approximate particle size in microns (strictly positive). Explicitly approximate — the only roughly-portable axis. |
| `size` | string (enum) | no | Qualitative coarseness on the standard seven-level scale (ordered). See [Grind `size` vocabulary](06-vocabularies.md#grind-size). Unknown → ignore the field, preferring `setting` / `microns_approx` when present. |

- `setting` is **free text** and **MUST NOT** be coerced to a number. Grinder
  scales are not portable, so the setting is preserved exactly as the sender
  expressed it.
  A consumer that meets a number in `setting` **MUST** read it as text, as a
  plain decimal: `22` and `22.0` as `"22"`, and `6.5` as `"6.5"`
  ([Repairs](07-versioning.md#repairs)).
- A consumer **MUST NOT** automatically apply `microns_approx` to a different
  grinder's dial.
- `size` sits **beside** `setting` and `microns_approx`, not above them. It is
  comparable across grinders in a way `setting` never is, and coarser-grained
  than `microns_approx`.
- **No cross-grinder conversion is defined or expected.** A consumer
  shows the sender's `grinder` / `setting` / `microns_approx` / `size` as
  stated and lets the user dial in their own equipment. It **MAY** show its own
  estimate of a setting for the user's grinder beside the sender's text, marked
  as the consumer's estimate. It **MUST NOT** emit that estimate as `setting`
  beside the sender's `grinder`. A user who takes a setting for their own
  grinder writes both members, `grinder` and `setting`.

---

## Step object

A brew is an **ordered sequence of actions**. Most steps are timed pours, but a
step can be an untimed prep action or a manipulation. **Array order is
authoritative.** `at_s` is an optional timing annotation, and a producer writes
`to_water` on pour-type steps. See [The data-guard
rule](#the-data-guard-rule) for how a consumer decides which steps carry water.
Across the steps that carry them, a producer **SHOULD** emit `at_s` and
`to_water` non-decreasing in array order. A consumer **MUST NOT** reorder steps
to repair a schedule that does not — it keeps array order and shows the numbers
it was given.

A producer **SHOULD** state `kind` on every step that adds no brew water. A step
without `kind` is a pour, and a consumer that names steps by kind calls it one.

```json
{ "kind": "pour",  "at_s": 30, "to_water": { "value": 150, "unit": "gram" }, "instruction": "slow circle pour" }
{ "kind": "bloom", "at_s": 0,  "to_water": { "value": 45,  "unit": "gram" }, "instruction": "saturate, swirl gently" }
{ "kind": "prep",  "instruction": "rinse filter, preheat dripper" }
{ "kind": "flip",  "instruction": "invert the AeroPress" }
{ "kind": "press", "at_s": 90, "instruction": "press gently over ~20s" }
{ "kind": "distribute", "instruction": "WDT until the bed is level" }
{ "kind": "pull",  "instruction": "line pressure to 3.5 s, then 9 bar" }
```

| Field | Type | Req? | Notes |
| --- | --- | --- | --- |
| `kind` | string (enum) | no | Default `pour`; unknown → `other`. `bloom` is pour-type — see [Bloom](#bloom). The value list lives in **one** place: [Vocabularies § Step `kind`](06-vocabularies.md#step-kind). |
| `at_s` | number | no | Seconds from brew start to cue this step. **Absent = sequential / user-paced** (prep, flips). |
| `to_water` | Measurement | no | Cumulative brew water poured by the **end** of this step. On a scale zeroed with the coffee in the brewer and any ice in the server, it is the reading. It counts water in, never beverage out. Same `{value,unit}` shape as `water`. A producer writes it on pour-type steps. A consumer schedules it on a step of any `kind` ([The data-guard rule](#the-data-guard-rule)). |
| `instruction` | string | no | Free-text how-to ("center then circle", "agitate", "shake the dripper"). Human text — see `lang`. |
| `label` | string | no | Present **only if** the author explicitly customized it. See the rule below. |
| `action_duration_s` | number | no | How long this step's action takes, in seconds. See [Action duration](#action-duration). |

### Cumulative water

`to_water` is **cumulative**. A [bloom](#bloom) to 30 g followed by a pour to
150 g means the second pour ends at 150 g, having added 120 g. A consumer shows
the cumulative target and, if it likes, the per-pour amount (the difference
from the nearest earlier step that carries `to_water`, or from zero when none
does).

A producer **SHOULD** keep every step's `to_water` at or below the recipe's
`water`, and **SHOULD** make the last step that carries `to_water` reach it.
Neither is a **MUST**, because a recipe may add water outside its pours
(bypass or dilution water, ice in the server) and a bloom-only recipe stops
short. A consumer shows the numbers it was given.

A validator **SHOULD** warn when a `to_water` is lower than an earlier one. The
usual cause is a source that prints the amount of each pour: a producer adds
those amounts up before it writes them.

### The data-guard rule

Whether a step is **water-bearing** (belongs in the pour schedule) is decided
by its **data**, not its `kind`. Any step that carries both `at_s` and a
usable `to_water` is water-bearing, whatever `kind` says. A consumer **MUST**
schedule water off that pair and **MUST NOT** gate scheduling on a `kind`
allowlist.

A consumer that follows this rule schedules a pour-type kind from a future
minor version with no code change. The corollary is the safety net. A step of a
kind that is not pour-type is scheduled too when it carries the pair, and keeps
its kind: a `stir` to 100 g is shown as a stir with a water target, not as a
pour. A step of an unrecognized kind that lacks the pair is shown through its
`instruction` and is not scheduled.

### Bloom

`bloom` is a **pour-type** step kind for the initial pre-wet: a short pour
(usually around twice the coffee's mass in water) that saturates the grounds
and lets trapped CO₂ escape before the main pour schedule continues:

```json
{ "kind": "bloom", "at_s": 0, "to_water": { "value": 45, "unit": "gram" } }
```

An ordinary `pour` (or kind-defaulted) step at `at_s: 0` is also valid for the
same pre-wet. Naming it `bloom` states the step's *purpose*, so a consumer can
render its own localized "Bloom" label.

### Action duration

`action_duration_s` is a single value, distinct from `at_s` (*when* the step
starts). It applies to any step whose action has a duration worth recording: a
slow controlled pour, a `press` (the plunge), a `stir`.

Paired with the water delta between this step and the nearest earlier step that
carries `to_water` (this step's `to_water` minus that step's, or minus zero when
none does), `action_duration_s` yields the pour **rate** in g/s.

### The derived-label rule

`label` carries a *customized* name only. A **derived or default** label
("Bloom", "Pour 2", "Drawdown") **MUST** be serialized as absent, so that each
consumer renders its own localized default from the step's position and kind.
Emitting "Bloom" would freeze one language into the data.

A blank `label` reads as absent ([Repairs](07-versioning.md#repairs)), so the
step shows its `instruction`.

### Mixed-capability consumers

Array order **MUST** be preserved by every consumer. A consumer that only
models timed pours builds its schedule with [the data-guard
rule](#the-data-guard-rule). It shows every other step **read-only** instead,
for example its `instruction` shown but unscheduled. Such a consumer
**MUST NOT** fail on a step kind it does not implement.

None of the [espresso kinds](#espresso-dose--yield) carry `to_water`.

---

## Addition object

One entry of [`additions`](#additions).

```json
{ "type": "ice", "amount": { "value": 80, "unit": "gram" } }
```

```json
{
  "type": "milk",
  "amount": { "value": 100, "unit": "gram" },
  "temperature": { "value": 65, "unit": "celsius" },
  "note": "oat"
}
```

| Field | Type | Req? | Notes |
| --- | --- | --- | --- |
| `type` | string | yes | What is added — an **open registry**, not a closed enum: any value is valid. Recommended: `ice` · `milk` · `sugar` · `syrup` · `water` · `cream`. See [Addition `type` vocabulary](06-vocabularies.md#addition-type). |
| `amount` | [Measurement](#measurement-object) | no | How much is added, by mass. Recommended unit `gram`. Omitted when the source lists an addition without a quantity — see [An addition without a quantity](#an-addition-without-a-quantity). |
| `temperature` | [Measurement](#measurement-object) | no | Temperature of the added liquid, where meaningful (for example steamed milk). Recommended unit `celsius`. |
| `note` | string | no | Free-text detail — brand, prep, sweetener kind. Human text — see `lang`. |

---

## Party object

A person or organization credited on a document. One shape for every credit:
recipe [`author`](#attribution-author-based_on), bean
[`roaster`](04-bean.md#fields), and each entry of an origin item's
[`producers`](04-bean.md#who-produced-it). A consumer renders a producer with
the code it already uses for a roaster or an author.

```json
{ "name": "Tetsu Kasuya", "url": "https://en.philocoffea.com" }
```

| Field | Type | Req? | Notes |
| --- | --- | --- | --- |
| `name` | string | yes | Display name, as the source writes it. Never empty. |
| `url` | string (URI) | no | The party's own page — a profile, site, or channel. |
| `type` | string (enum) | no | `person` · `organization`, when known. Absent/unknown → infer from the crediting field. See [Party `type`](06-vocabularies.md#party-type). |
| `role` | string | no | The part this party played, on any credit. An [open registry](06-vocabularies.md#producer-role). |
