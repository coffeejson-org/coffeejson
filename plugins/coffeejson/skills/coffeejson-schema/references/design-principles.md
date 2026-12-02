# CoffeeJSON design principles, the house style

The rules that decide field shapes. Where this file and the specification
differ, the specification wins.

## 1. Provenance tiers

Decide the tier first. Every field is a measured fact, a declared claim, or an
attributed opinion, and it is encoded as its tier requires. Read the tiers and
the exclusion test in `docs/spec/01-overview.md`, section How the data is
modeled, principles 1 and 4. A field that fits no tier is out of the format.

Credit goes to one of three members, defined in `docs/spec/03-recipe.md`,
section Attribution: `author`, `based_on`, or the envelope's `generator`.
`generator` is not exported to JSON-LD.

## 2. Value vocabularies, three tiers with a stated dividing line

Choose the tier deliberately. First read the opening of
`docs/spec/06-vocabularies.md`. It holds the tiering rule, the one-way promotion
rule with its three gates, and the dividing line for unknown values.

| Tier | Schema shape |
| --- | --- |
| Closed enum | `enum` |
| Open registry | plain `string`, with registry data and recommended values in prose |
| Free string | `string` |

Producer strictness and consumer leniency are in `docs/spec/07-versioning.md`,
section The published schema. Registry ids are in its section Registry
governance.

## 3. Quantities, `{value, unit}` against a bare number

- **A dimensioned quantity** is decided in `docs/spec/03-recipe.md`, section
  Measurement object. Its unit identifiers are in `docs/spec/06-vocabularies.md`,
  section Units. Reuse the existing measurement `$defs` for mass, water,
  temperature, pressure and altitude.
- **Every measurement carries a range.** See `docs/spec/03-recipe.md`, section
  Stated windows.
- **Durations** are a bare non-negative number of seconds with the `_s` suffix,
  as in `at_s`. The suffix is `_s`, not `_seconds`.
- **Dimensionless** values are a bare number, as in `ratio` and a percentage
  from 0 to 100.
- **Always constrain.** `minimum: 0` for non-negatives, `exclusiveMinimum: 0`
  where zero is meaningless, as for `ratio`.

**The required-unit trap.** A unit intended for a required measurement is
breaking in effect. `docs/spec/07-versioning.md`, section How the format changes,
states it, along with the same hazard for `basis`.

## 4. Naming

- `snake_case` keys. Values, slugs and codes follow the casing rule in the
  opening of `docs/spec/06-vocabularies.md`.
- Name by meaning, suffix by unit or type, as in `roast_date`, `water_temp`,
  `at_s`.
- **An attributed field carries the attribution in its name.** `roaster_notes`,
  not `tasting_notes`.
- **Do not overload "Ref".** A rich object is not a `*Ref`. A bare id string
  is, as in `bean_ref` and `recipe_ref`. `$def` names are invisible on the wire
  and follow the same care.
- Match the naming, casing and pattern of sibling fields before inventing
  anything. Consistency beats novelty.

## 5. Internationalization, locale-neutral wire and localized edges

- Nothing on the wire is display text except deliberate human prose. Machine
  ids and external standards do the rest, meaning ISO 3166-1 alpha-2 country
  codes, BCP-47 language tags through the `langTag` pattern in `$defs`, ISO
  8601 dates through `format: date`, and locale-neutral JSON numbers.
- A second language is an overlay. See `docs/spec/03-recipe.md`, section
  Localizations.
- No continent or other derived facets. Consumers derive them from codes.
- Sortable where users will sort. Ordered enums are ordered in the schema
  listing. Free text is not sortable, so where sorting matters the structured
  twin exists beside the verbatim one, as `grind.size` sits beside
  `grind.setting`.

## 6. Structure and extensibility

- **The envelope is arrays, always.** See `docs/spec/02-envelope.md`, section
  Fields.
- **Objects are open.** No `additionalProperties: false` anywhere in the
  runtime schema, because unknown members must validate. The strict counterpart
  is the generated authoring schema (`docs/spec/07-versioning.md`, section The
  published schema).
- **`$defs` reuse.** The second consumer of a shape graduates it to a `$def`.
  One shape, one home.
- **Keywords a draft-07 validator has.** The schema declares 2020-12. Every
  keyword in it is also a draft-07 keyword, apart from three renames, which are
  `$defs`, `dependentSchemas` and `dependentRequired`. A 2020-12-only keyword
  such as `prefixItems`, `unevaluatedProperties`, `unevaluatedItems`,
  `$dynamicRef`, `$dynamicAnchor` or `$vocabulary` needs a stated reason. It
  shuts out an implementer whose language has only a draft-07 validator, and a
  hand-written validator can report it as an error on every document it
  appears in.
  `unevaluatedProperties` is not needed, because the authoring `recipe` def
  declares all of its properties at the outer level and the `basis` switch
  introduces no property names of its own. Keep new conditionals that way.
- **Lean extensible when a container is genuinely in play.** Where the fork is
  a bare scalar now against a small object that can grow members, and future
  flexibility is plausible, weigh the container seriously. `addition` began as
  a type and an amount and gained `temperature` and `note`. The minimalism
  principle guards against speculative *fields*, not against giving a real
  field room to breathe.
- **Conditional structure uses explicit switches, not inference.** `basis`
  selects the water-basis or yield-basis requirement through `if`, `then` and
  `else`. `method` stays descriptive.
- **Semantic rules JSON Schema cannot express stay in prose.** Do not contort
  the schema to fake them.

## 7. The schema.org stance

- **Align where a true equivalent exists**, mapped into house naming. The current
  mapping is in `packages/core/README.md`.
- **Diverge deliberately** where coffee-domain precision has no schema.org
  home, as with process, grind, ratio, `basis` and percentage-weighted blend
  origins. Do not flatten real domain structure to fit Recipe's strings.
- **Every new field states its JSON-LD mapping intent,** or states that it is
  not exported, as `generator` is not.

## 8. Minimalism and reserve-by-name

- **Growth areas that are foreseen but unbuilt are reserved by name** in
  `docs/spec/07-versioning.md`, section Reserved extensions.
- **Omit rather than emit defaults.** A false boolean and a defaulted enum
  serialize as absent.

## 9. Compatibility posture

`docs/spec/07-versioning.md`, section How the format changes, states the
policy.
