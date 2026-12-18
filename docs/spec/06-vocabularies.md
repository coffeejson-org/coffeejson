# Vocabularies & registries

CoffeeJSON is [locale-neutral on the
wire](01-overview.md#how-the-data-is-modeled). This document is the single
home for every controlled vocabulary.

This chapter is part of CoffeeJSON v1.3.

Three kinds appear here:

- **Closed enums** — small, stable value sets defined entirely by the
  specification (for example `roast_level`). New values arrive only with a
  spec revision.
- **Open registries** — curated, extensible lists of ids with an explicit
  escape hatch (`gear`, `varietal`, `country`, addition `type`). Coverage
  grows over time and is never required to be complete, because an
  off-registry value always has a defined fallback.
- **Free strings** — values carried verbatim (`setting`, `harvest_time`), or
  still exploratory and **reserved for a future registry** (`drying_method`,
  `certifications`).

**The tiering rule.** A vocabulary is a *closed enum* when its value set is
small and stable, and implementations compare or convert by its values. There,
a wrong guess is worse than no value. It is an *open registry* when the set is
open-ended but canonical ids help localization and matching. It stays a *free
string* when the value is inherently verbatim or the space is still
exploratory.

**Promotion is one-way.** A free string can later be backed by a registry:
pure data plus SHOULD guidance, which changes no document's validity. A closed
enum grows by minor revision. Each candidate value passes three gates:

- **common** — real sources keep stating the concept and this vocabulary
  cannot express it. Both outcomes count: documents that land in the fallback,
  *and* documents that omit the field. A careful producer omits the field when
  the fallback would say less than the source did while looking like a
  positive claim.
- **converged** — the field has settled on one name for it.
- **queryable** — consumers would filter by it. A value meaningful only
  inside one producer's own lineup fails here however often it appears.

A shipped free string never becomes an enum, because that would invalidate
existing documents.

**Unknown-value handling — the dividing line.** **Categorical** sets, where
"something not listed" is itself a usable answer, map unknown values to
**`other`** (`method`, step `kind`, `process`, `form`, filter `material`).
**Ordered scales and claims**, where a wrong bucket would assert something
false about the coffee, are **ignored** (`roast_level`, grind `size`, party
`type`, `preferred_extraction`). **Derivable switches**, where the document's
own data answers the question, are **derived** (`origin.type` from the item
count, and `basis` from the quantities present). An enum defines an `other`
value exactly when mapping to it is safe. A vocabulary without `other` follows
its stated ignore or derive rule. The [index](#index) and each section state
the recovery.

**Casing.** Enum values and free-string tokens are lowercase `snake_case`
(`pour_over`, `raised_bed`). Registry slugs are `kebab-case` (`hario-v60`).
Externally standardized codes follow their standard (ISO 3166-1 uppercase
alpha-2; BCP-47 canonical casing).

Some free strings are **human text carried verbatim**, not tokens: a grinder
`setting`, a `harvest_time`, a flavor descriptor. They have no casing rule.
They keep the source's own spelling, spacing and case, and a producer **MUST
NOT** tokenize them. Where two such values need to be compared, the section
that defines them says how.

For **all** of them, an unrecognized value **MUST NOT** cause a consumer to
fail ([forward-compatibility
contract](01-overview.md#the-forward-compatibility-contract-summary)). The
published JSON Schema is never an inbound import gate ([Versioning § The
published schema](07-versioning.md#the-published-schema)).

## Index

| Vocabulary | Kind | Used by | Fallback for unknown value |
| --- | --- | --- | --- |
| [Units](#units) | closed | `recipe.coffee`, `recipe.water`, `recipe.yield`, `recipe.water_temp`, `recipe.pressure`, `recipe.steps[].to_water`, `recipe.additions[].amount`, `recipe.additions[].temperature`, `tasting.measured.yield`, `bean.origin.items[].altitude` | Treat measurement as absent |
| [`method`](#method) | closed | `recipe.method` | `other` |
| [`basis`](#basis) | closed | `recipe.basis` | Derive from the quantities present |
| [Step `kind`](#step-kind) | closed | `recipe.steps[].kind` | `other` |
| [Grind `size`](#grind-size) | closed | `recipe.grind.size` | Ignore field (prefer `setting`/`microns_approx`) |
| [`process`](#process) | closed | `bean.process`, `bean.origin.items[].process` | `other` |
| [Filter material](#filter-material) | closed | `recipe.filter.material` | `other` |
| [`roast_level`](#roast_level) | closed | `bean.roast_level` | Ignore field |
| [`form`](#form) | closed | `bean.form` | `other` |
| [`preferred_extraction`](#preferred_extraction) | closed | `bean.preferred_extraction` | Ignore field |
| [`origin.type`](#origintype) | closed | `bean.origin.type` | Derive from item count |
| [Party `type`](#party-type) | closed | `author.type` · `roaster.type` (any [Party](03-recipe.md#party-object)) | Ignore field; infer by role |
| [Gear registry](#gear-registry) | open | `recipe.brewer`, `recipe.basket`, `recipe.grind.grinder` (`id`) | `label` → `brand`/`model` |
| [Addition `type`](#addition-type) | open | `recipe.additions[].type` | Handled generically |
| [Producer `role`](#producer-role) | open | `producers[].role` (any [Party](03-recipe.md#party-object)) | Display beside the name |
| [Varietal registry](#varietal-registry) | open | `bean.varietals[]` | Pass through verbatim |
| [`drying_method`](#drying-method) | free² | `bean.drying_method` | Pass through verbatim |
| [`certifications`](#certifications) | free² | `bean.certifications[]` | Pass through verbatim |
| [Flavor descriptors](#flavor-descriptors) | free² | `tasting.descriptors[]` | Pass through verbatim |
| [Country codes](#country-codes) | open¹ | `bean.origin.items[].country` | Pass through verbatim |

¹ Country codes are an external standard (ISO 3166-1), referenced rather than
curated by CoffeeJSON.

² The **free-string** kind: no controlled vocabulary, and a consumer passes
every value through unchanged.

---

## Closed enums

### Units

Used by every [Measurement](03-recipe.md#measurement-object) and by
[`bean.origin.items[].altitude`](04-bean.md#altitude-object).

| Dimension | Unit identifier | Conversion to recommended store |
| --- | --- | --- |
| Mass | `gram` | already grams |
| Mass | `ounce` | `1 ounce = 28.349523125 gram` |
| Volume | `milliliter` | brew water only: `1 milliliter` counts as `1 gram` — see below |
| Temperature | `celsius` | already Celsius |
| Temperature | `fahrenheit` | `celsius = (fahrenheit − 32) × 5⁄9` |
| Length | `meter` | already meters |
| Length | `foot` | `1 foot = 0.3048 meter` |
| Pressure | `bar` | already bar (the only pressure unit) |

**Volume is water-only, and converts by convention.** `milliliter` is
accepted by [`recipe.water`](03-recipe.md#water-quantity) and
[`step.to_water`](03-recipe.md#step-object) and by nothing else. There a
consumer counts 1 mL as 1 g. That is the format's nominal conversion, not a
measurement of hot water, and the file keeps `milliliter`. See [Recipe §
Water quantity](03-recipe.md#water-quantity).

`ounce` is the avoirdupois **mass** ounce (28.349523125 g), never a fluid
ounce. A source that states brew water in *fluid* ounces states a volume. Emit
`milliliter` (10 fl oz ≈ 296 mL), and never `gram` or `ounce`: the file keeps
what its source stated. A consumer then counts those 296 mL as 296 g, as it
counts any brew water by volume.

Producers **MUST** emit the canonical identifiers above and **MUST NOT** emit
symbols or localized labels such as `g`, `oz`, `C`, `°C`, `grams`, or `グラム`.
The identifiers are CoffeeJSON's own. They are not UCUM, QUDT, or UN/CEFACT
codes, and the format defines no mapping to any of them. Consumers **MUST**
convert any unit they recognize and **MUST** treat a measurement with an
unrecognized unit as absent (never guess).

### `method`

The brewing technique. Used by `recipe.method`. Unknown value → `other`.

| Value | Meaning |
| --- | --- |
| `pour_over` | Gravity percolation with a manual pour (V60, Kalita, Origami…). |
| `immersion` | Steep then separate (full-immersion drippers, steep-and-release). |
| `aeropress` | AeroPress, any orientation. |
| `french_press` | Full-immersion plunger pot. |
| `moka` | Stovetop moka pot. |
| `cold_brew` | Long ambient / cold extraction. |
| `siphon` | Vacuum / siphon brewer. |
| `cezve` | Cezve / ibrik / Turkish. |
| `drip` | Batch / automatic filter machine. |
| `capsule` | Pod / capsule system. |
| `espresso` | Pressurized extraction — dose in, beverage **yield** out (typically paired with `basis: "yield"`, the structural switch). |
| `other` | Anything not listed, or unknown. |

`method` is descriptive only and does not itself change field requirements.
The recipe's [`basis`](#basis) is the structural switch.

### `basis`

Used by `recipe.basis`, **the structural switch** for which brew quantity a
recipe states. Default `water` when absent. Unknown → **derive the effective
basis from the quantities present**.

| Value | Meaning |
| --- | --- |
| `water` | Stated by total brew water (the default): requires `water` **or** `ratio`, which each fix the other given the always-required `coffee`; `yield` MAY additionally state the beverage out. |
| `yield` | Stated by beverage mass out (espresso's basis): requires `yield`; **MUST NOT** carry `water` or `ratio`. |

A new `basis` value is **breaking in effect** and waits for a major version
([Versioning § The required-quantity trap](07-versioning.md#versioning)). A
consumer can still meet an unknown value: a newer-major document, or malformed
input such as a hand-authored `basis: "espresso"`. It derives the effective
basis from the data, **in this order**, because a water-basis recipe MAY state
a `yield` too: `water` **or** `ratio` present → water-basis. Otherwise `yield`
present → yield-basis. Otherwise the recipe states no brew quantity, and its
title, steps, and notes still render.

### Step `kind`

Used by `recipe.steps[].kind`. **Default `pour`** when absent. Unknown →
`other`. `pour` and `bloom` are the **pour-type** kinds. See [Recipe § The
data-guard rule](03-recipe.md#the-data-guard-rule) for how a consumer decides
whether *any* step, including a future pour-type kind, is water-bearing.

| Value | Timed? | Meaning |
| --- | --- | --- |
| `pour` | usually | Add water. Carries `to_water`; usually carries `at_s`. |
| `bloom` | usually | Initial pre-wet pour — saturates the grounds before the main schedule. Carries `to_water` + `at_s` like `pour`. See [Recipe § Bloom](03-recipe.md#bloom). |
| `prep` | no | Preparation (rinse filter, preheat). |
| `wait` | usually | An interval with no action — a steep, a rest between pours, a cold-brew hold. Carries `at_s` and/or `action_duration_s`; moves no water. |
| `stir` | optional | Agitate the slurry. |
| `flip` | no | Invert the brewer (for example inverted AeroPress). |
| `valve_open` | no | Open the brewer's valve — a Hario Switch released to drain. |
| `valve_close` | no | Close the brewer's valve — a Switch shut to steep as an immersion. |
| `press` | optional | Apply pressure / plunge. |
| `drawdown` | optional | The bed draining after the last pour, when the author calls it out as its own step. |
| `distribute` | no | Distribute / settle the grounds in the basket (WDT). |
| `tamp` | no | Compact the puck. |
| `pull` | optional | Run the espresso shot. Instructions only — the shot's numbers live on the recipe. |
| `other` | optional | Any step kind not listed, or unknown. |

A consumer preserves a step whose kind it does not model and shows it
read-only ([Recipe §
Mixed-capability consumers](03-recipe.md#mixed-capability-consumers)).

`valve_open` and `valve_close`, like `flip`, move no water.

Not a value here: **`swirl`**. Agitating the slurry is `stir`, whichever
motion the author describes.

### Grind `size`

Used by `recipe.grind.size`: qualitative coarseness on a standard perceptual
scale (ordered). Unknown → **ignore the field**, and prefer `setting` /
`microns_approx` when present.

`extra_fine` · `fine` · `medium_fine` · `medium` · `medium_coarse` · `coarse` ·
`extra_coarse`

An ordered scale, finest to coarsest. `extra_fine` suits espresso,
`extra_coarse` suits cold brew / French press, and pour-over sits in the
middle grades.

### `process`

Post-harvest processing. Used by `bean.process` and, per blend component, by
`bean.origin.items[].process`. Unknown → `other`.

**Both fields are list-valued.** See [Bean § Processes are a
set](04-bean.md#processes-are-a-set).

| Value | Meaning |
| --- | --- |
| `washed` | Fully washed / wet process. |
| `natural` | Dry / natural process. |
| `pulped_natural` | Pulped natural. |
| `honey` | Honey process. |
| `anaerobic` | Anaerobic fermentation. |
| `carbonic_maceration` | Carbonic maceration — whole cherries ferment in a sealed vessel under carbon dioxide. Naming it is not also a claim of `anaerobic`. A coffee stated as both carries both. |
| `wet_hulled` | Wet-hulled (*giling basah*) — the bean is hulled at high moisture, the standard method across Sumatra. |
| `other` | Any process not listed, or unknown. |

A roaster's own process name stays in the bean's `description` or, for a blend
component, often in the origin item's `name`. `process` carries the
**comparable categories**. "Koji Natural" names a fermentation this list has
no id for, so it is `["natural"]` plus the roaster's words in prose.

### Filter material

Used by `recipe.filter.material`: what the brew filter is made of. Unknown →
`other`.

| Value | Meaning |
| --- | --- |
| `paper` | A paper filter: retains oils and fines, giving a cleaner cup. |
| `metal` | A metal mesh or perforated screen — a French press plunger, a reusable cone. |
| `cloth` | A cloth / flannel filter. |
| `other` | Any filter material not listed, or unknown. |

See [Recipe § Filter object](03-recipe.md#filter-object).

**Not** a value here: "no filter". It would invite producers to assert absence
where they mean silence.

### `roast_level`

Used by `bean.roast_level`. An **ordered** scale. Unknown → ignore the field
(prefer `roast_agtron` if present).

`light` · `light_medium` · `medium` · `medium_dark` · `dark` · `extra_dark`

Six values, matching the scale specialty coffee is sold and filtered with at
retail. `extra_dark` covers French / Italian-style roasts. A roaster's own
scale name stays in the bean's `description` ([Bean § Roast level and
Agtron](04-bean.md#roast-level-and-agtron)).

### `form`

Used by `bean.form`. Unknown → `other`.

| Value | Meaning |
| --- | --- |
| `bean` | Whole bean. |
| `ground` | Pre-ground. |
| `pod` | Sealed capsule / pod system (for example Nespresso-style). |
| `drip_bag` | Single-serve drip bag (pre-portioned, hangs on the cup). |
| `instant` | Soluble / instant coffee. |
| `other` | Any form not listed, or unknown. |

### `preferred_extraction`

Used by `bean.preferred_extraction`: the extraction style the roaster
developed the roast for, as printed on the bag ("Preferred Extraction:
Espresso"). Unknown → ignore the field. See [Bean § Preferred
extraction](04-bean.md#preferred-extraction).

| Value | Meaning |
| --- | --- |
| `espresso` | Developed for espresso. |
| `filter` | Developed for filter / gravity brewing. |
| `omni` | Developed to work across both. |

### `origin.type`

Used by `bean.origin.type`. Unknown / absent → derive from `items.length` (one
item → `single`, more → `blend`).

`single` · `blend`

### Party `type`

Used by the [Party object](03-recipe.md#party-object)'s `type`: whether the
credited party is a `person` or an `organization`, when the source makes it
clear. Unknown or absent → **ignore the field and infer from the crediting
field**. An `author` reads as a person. A `roaster` reads as an organization.
A party whose [`role`](#producer-role) is `farm`, `cooperative`,
`washing_station` or `mill` reads as an organization. Any other role, or none,
leaves it unstated.

---

## Open registries

Open registries are curated id/alias/label data maintained beside this
specification as plain JSON in the repository's `registries/` directory. They
are served from the canonical host so any consumer can sync them:
[`gear.json`](https://coffeejson.org/registries/gear.json) ·
[`varietals.json`](https://coffeejson.org/registries/varietals.json) ·
[`addition-types.json`](https://coffeejson.org/registries/addition-types.json)
·
[`producer-roles.json`](https://coffeejson.org/registries/producer-roles.json).
The sections below state each registry's rules, with illustrative seeds. **The
JSON files are the data.** See [Versioning § Registry
governance](07-versioning.md#registry-governance).

### Gear registry

The set of known slugs for the [Gear](03-recipe.md#gear-object) `id` field
(brewers, grinders, and baskets), and for scales and kettles. Kebab-case
slugs. **Non-exhaustive by design.** `id: "custom"` plus a `label` always
works, so missing coverage never blocks a share. A producer that has no name
for a piece of custom gear omits that Gear object, because a `label` written
only to fill the member names nothing. The canonical list is
[`registries/gear.json`](https://coffeejson.org/registries/gear.json). Each
entry carries a neutral `label`, its `roles`, a `category` where it brews, and
`brand`/`model` where unambiguous, and may carry `aliases`, `former_labels`
and `names`. `"custom"` is the reserved escape hatch and not an entry.

**The file is the list.** No schema enumerates gear ids. Whether an `id` is in
the registry is a lookup against this file
([Versioning § The published schema](07-versioning.md#the-published-schema)).
The file carries `version`, the date of its last change as `YYYY-MM-DD`, and
any change to an entry moves it. A consumer takes a newer registry by replacing
the file.

**`roles` says what part an entry plays; `category` says how it brews.**

A `brewer` attaches at [`recipe.brewer`](03-recipe.md#fields), a `grinder` at
[`grind.grinder`](03-recipe.md#grind-object), and a `basket` at
[`recipe.basket`](03-recipe.md#fields). A `scale` and a `kettle` attach
nowhere: no recipe member takes one.

An **all-in-one carries more than one** — `breville-barista-express` and
`xbloom-studio` are `["brewer", "grinder"]`. A consumer listing every brewer
tests `roles` for `brewer` rather than enumerating brew families.

Only a brewer has a `category`: `dripper` · `pour-over-machine` · `drip` ·
`immersion` · `stovetop` · `espresso-machine` · `capsule`. It overlaps
[`method`](#method) without mirroring it. `method` is the technique, and
`category` is the kind of device. The three devices that are easily confused:
**`dripper`** is the vessel you pour into by hand (`hario-v60`),
**`pour-over-machine`** is the motor that performs the pour for you
(`xbloom-studio`), and **`drip`** is the batch filter running one shower head
over a flat bed.

**An entry names a product at the granularity a source names it** — the
family (`hario-v60`, `kalita-wave`, `vst-precision`), never its sizes,
materials or generations. Those go in the Gear object's own
[`variant`](03-recipe.md#gear-object), as the maker prints them:

```json
{ "id": "hario-v60",    "variant": "02" }
{ "id": "kalita-wave",  "variant": "185" }
{ "id": "kono-meimon",  "variant": "MDN-41" }
{ "id": "vst-precision", "variant": "18 g" }
{ "id": "varia-vs3",    "variant": "Gen 2" }
```

An `id` names a family, and a family's generations can number their dials
differently (`fellow-ode`, `variant: "Gen 2"`). So a consumer compares two
grinder settings only when both Gear objects carry the same `id` and do not
state two different `variant`s. Where one or both state none, the generation is
unknown: the settings can be compared, and the consumer shows the `variant` that
is stated. Case, spaces and punctuation make no difference: `Gen 2` and `gen2`
are one `variant`.

A few entries also list `aliases` — true synonyms of the same product, such as
a vendor's own name for an OEM design (`turin-df64` for `df64`) or a regional
brand name (`sage-bambino` for `breville-bambino`). **An alias is never a
variant designation.** `vst-18g` is not an alias of `vst-precision`, because
resolving it would silently discard the dose. **An alias names one product.**
A published alias that names more than one is removed ([Versioning § Registry
governance](07-versioning.md#registry-governance)).

A producer **SHOULD** emit the canonical `id`; a consumer that resolves aliases
matches more sources, and one that does not still falls back correctly.

Seed entries (illustrative, not the complete list):

| Category | Example slugs |
| --- | --- |
| Drippers | `hario-v60` · `chemex` · `kalita-wave` · `origami` · `orea` · `april` · `clever-dripper` |
| Pour-over machines | `xbloom-studio` |
| Immersion | `aeropress` · `french-press` · `siphon` |
| Stovetop | `moka-pot` · `cezve` |
| Espresso machines | `breville-barista-pro` · `profitec-pro-600` · `rocket-appartamento` |
| Baskets | `vst-precision` · `ims-precision` · `pullman-876` |
| Scales | `acaia-pearl` · `acaia-lunar` · `timemore-black-mirror-nano` |
| Kettles | `fellow-stagg-ekg` · `chemex-gooseneck-chettle` · `timemore-fish-smart` |
| Grinders | `comandante-c40` · `1zpresso-jx` · `fellow-ode` · `baratza-encore` · `df64` |

**Matching rule.** A consumer matches on `id`, with the fallbacks in [Recipe §
Gear object](03-recipe.md#gear-object).

With a known `id`, `label` still carries what the source itself called the
thing, in its own language (`"ドリッパー01（V60）"`). A consumer **MAY** show that as
provenance beside its own label.

**An `id` is identity, and a name is display.** An `id` never changes
([Versioning § Registry governance](07-versioning.md#registry-governance)), and
an entry's `label` may. A consumer **SHOULD** store a Gear object's `id` and
what the document said beside it, and **SHOULD** pick the name it shows at the
time it shows it, from the registry it holds then. It **SHOULD NOT** compare a
stored `label` with the registry's: one that differs is the document's own,
not a stale copy, and a consumer that re-emits the Gear object **SHOULD** emit
the `label` it stored, unchanged.

**Names are the maker's own.** An entry's `names` maps a BCP-47 language tag
to `{ "name", "source" }`: `name` is the name the maker itself publishes for the
product in that language, and `source` is the `https` page that prints it. A
name is never a translation, so an entry whose maker publishes one name has no
`names`. A consumer showing an entry's name **SHOULD** show
`names[<locale>].name` where the entry has one for the reader's locale, and
`label` otherwise.

`former_labels` lists the labels an entry had before, newest first. A consumer
that stored a name and no `id` **MAY** match that name against an entry's
`label` and `former_labels` to recover the `id`, and stores the `id` from then
on.

The roles named above are the whole set, which this repository's registry
check enforces. A new role changes this section and that check together, not
the registry alone.

### Addition `type`

**An open registry, not a closed enum.** Unlike `kind`, `process`, or
`roast_level`, `recipe.additions[].type` has no fixed value set in the schema.
Any non-empty string is valid. Recommended values, for interoperability:

`ice` · `milk` · `sugar` · `syrup` · `water` · `cream`

The canonical list is
[`registries/addition-types.json`](https://coffeejson.org/registries/addition-types.json).

Only `ice` has a defined effect. It marks the recipe **iced** ([Recipe §
Additions](03-recipe.md#additions)). A producer **SHOULD** prefer the
recommended values when they apply. A consumer **MUST** accept and show any
other string generically (a flavored syrup's brand name, a bypass-water
technique with its own house term) rather than reject it.

### Producer `role`

**An open registry, not a closed enum.** `role` says what part a credited
party played. Any non-empty string is valid. The recommended values name the
parts an origin's producers play, and are what the registry is for:

`producer` · `farm` · `cooperative` · `washing_station` · `mill` · `exporter`

The canonical list is
[`registries/producer-roles.json`](https://coffeejson.org/registries/producer-roles.json).

`role` is an ordinary member of the [Party](03-recipe.md#party-object) shape,
so any credit may carry one, such as a recipe `author` credited as the barista
who developed it. Outside [`producers`](04-bean.md#who-produced-it), a
producer emits the source's own word. A producer **SHOULD** prefer the
recommended values when they apply. It **SHOULD** omit `role` entirely when
the source names a party without labeling its part, rather than guess. A
consumer **MUST** show an unrecognized role beside the name rather than drop
the party, and **MUST NOT** treat a role-less entry as less real than a roled
one.

`role` is about the part played, not the legal kind of party. That is
[`type`](#party-type), and the two are independent axes.

### Varietal registry

Canonical varietal names for `bean.varietals[]`, plus an alias map from common
synonyms and breeding codes to a canonical name. The canonical data is
[`registries/varietals.json`](https://coffeejson.org/registries/varietals.json).

**Each entry says what kind of name it is.** `Heirloom` covers thousands of
Ethiopian genotypes and `Pacamara` is one 1958 cross.

| `kind` | What the name denotes | Registry examples |
| --- | --- | --- |
| `cultivar` | one named selection | `Bourbon` · `Gesha` · `SL28` · `Castillo` |
| `group` | a breeding family covering many selections | `Catimor` · `Sarchimor` |
| `landrace` | an undifferentiated local population | `Heirloom` · `Kurume` · `Wolisho` |
| `species` | a species named as the varietal | `Liberica` · `Robusta` · `Eugenioides` |
| `botanical_variety` | a named variety within a species | `Excelsa` · `Nganda` |
| `interspecific_hybrid` | a cross between two species | `Timor Hybrid` |
| `f1_hybrid` | a first-generation controlled cross | `H1` · `Starmaya` · `Milenio` |

`species` carries the botanical epithet the name is sold as — `arabica` ·
`canephora` · `liberica` · `eugenioides` · `stenophylla` · `racemosa` ·
`charrieriana` · `congensis` · `anthonyi` · `brevipes` · `kapakata` ·
`kivuensis` · `mauritiana`, and `a-x-b` for a true cross. **An arabica
cultivar carrying Timor Hybrid ancestry is `arabica`**: `Catimor`, `Castillo`
and `Ruiru 11` are all `arabica`, and only `Timor Hybrid` itself is the cross.

**Both members are optional.** A name whose parentage is genuinely disputed
omits the key rather than guessing.

Both members are **annotations on the match, never a constraint on a
document**. `bean.varietals[]` stays an array of strings, and a producer emits
what the roaster claimed. The `kind` set is open: an unrecognized value is
ignored, not an error.

Canonical examples: `Bourbon` · `Caturra` · `Catuai` · `Typica` · `Gesha` ·
`SL28` · `SL34` · `Heirloom` · `Pacamara` · `Pacas` · `Mundo Novo`.

Alias examples (alias → canonical):

| Alias / code | Canonical |
| --- | --- |
| `Geisha` | `Gesha` |
| `ゲイシャ` | `Gesha` |
| `ブルボン` | `Bourbon` |
| `CAT129`, `Nyika` | `CAT129` (a.k.a. Nyika) |
| `H1`, `Centroamericano` | `H1` |

A producer **SHOULD** emit a canonical name when it knows one. A consumer that
does not recognize a value **MUST** pass it through unchanged.

**Aliases carry scripts, not just spellings.** A roaster that publishes in
Japanese writes `ゲイシャ` and gives no Latin original. The alias map lets a
consumer that filters for Geisha find that document. **The document keeps the
source's own value**, and matching happens against the registry. A
transliteration at transcription time would be authoring, so the consumer's
lookup normalizes, never the producer.

### Flavor descriptors

What a drinker tasted, for [`tasting.descriptors[]`](05-tasting.md#fields):
`blackberry`, `floral`, `dark chocolate`.

**Free strings, and uncurated by design.** CoffeeJSON ships no descriptor list
and reserves none. A producer emits the words its users chose, and does not
align them to a published lexicon, which is a
[reserved extension](07-versioning.md#reserved-extensions). A consumer
**MUST** pass every descriptor through and show it verbatim rather than drop,
tokenize or rewrite it. A list would lose the drinker's own words.

A descriptor is **display text, not an id**: `dark chocolate` rather than
`dark_chocolate`. The `snake_case` token rule above does not reach it.

**Comparing two descriptors.** A consumer that needs to know whether two
descriptors are the same (to match a cup against another, or filter a
library) compares them by **folding case and trimming leading and trailing
whitespace**, and nothing further. `Dark Chocolate`, `dark chocolate` and
`  dark chocolate ` are one descriptor. `dark-chocolate` is a different one.
No stemming, no synonym table, no punctuation stripping. Whatever the
comparison decides, what is **stored and displayed** is still the string the
document carried.

A consumer **MUST NOT** merge descriptors with
[`bean.roaster_notes`](04-bean.md#roaster-notes).

### Drying method

`bean.drying_method` is defined in [Bean § Drying
method](04-bean.md#drying-method). **No controlled vocabulary.** It is a free
string. A consumer renders it (for example by Title-casing a slug) and
**MUST** pass an unrecognized value through unchanged.

### Certifications

`bean.certifications[]` is defined in [Bean §
Certifications](04-bean.md#certifications). **No controlled vocabulary.** A
consumer **MUST** pass unknown values through unchanged.

### Country codes

`bean.origin.items[].country` uses
[ISO 3166-1 alpha-2](https://en.wikipedia.org/wiki/ISO_3166-1): two uppercase
letters, for example `ET` (Ethiopia), `CO` (Colombia), `KE` (Kenya), `BR`
(Brazil), `GT` (Guatemala), `PA` (Panama), `ID` (Indonesia).

A consumer renders the country name in its own locale from the code. A value
that is not a valid ISO code **SHOULD** be passed through verbatim rather than
dropped.

Continent / region-group facets (*Africa*, *Central America*, …) are
**derived** by consumers from the code. CoffeeJSON carries no continent
field.
