# The mistakes that actually happen

## Read the published table first

Before you write a quantity, a step, a grind or an origin, read the table of
mistakes in `/agents.md` on the canonical host.

## What transcription adds

| Wrong | Right | Why |
| --- | --- | --- |
| `"process": "washed"` | `"process": ["washed"]` | `process` is a list on the bean and on each origin item. A scalar was a valid shape once and the schema now rejects it. |
| `"roaster": "Example Roastery"` | `"roaster": { "name": "Example Roastery" }` | A roaster is a Party. A bare string was a valid shape once and the schema now rejects it. |
| `"producer": { "name": "Example Farm" }` | `"producers": [{ "name": "Example Farm" }]` | There is no singular member. One farm is an array of one. |
| `"source": "https://example.com/guide"` | `"based_on": "https://example.com/guide"` | There is no `source` member. The producing application belongs to the envelope's `generator`, which is a different question again. |
| `"images": ["https://example.com/img/placeholder.jpg"]` | omit `images` | An image URL you constructed, guessed from a pattern, or lifted from the site's furniture is a fabricated pointer. Absolute URLs the source actually gives, or nothing. |
| `"rest_days": { "min": 14 }` inferred from a roast date | omit `rest_days` | The rest window is the roaster's recommendation and is not derivable from the calendar. |
| `"water"` computed from a printed dose and ratio | state the `ratio` the page printed, and omit `water` | A water-basis recipe needs `water` **or** `ratio`. Computing the total asserts a figure the source never gave. |
| `"type": "pour"` on a step | `"kind": "pour"` | The member is `kind`. Not `type`, not `step`, not `action`. |
| `"duration_s": 10` | `"action_duration_s": 10` | `action_duration_s` is how long the action takes. There is no `duration_s`. |
| `"label": "Bloom"` | omit `label`, and set `"kind": "bloom"` | A derived or default label freezes one language into the data. Each consumer renders its own. |
| `"action_duration_s": null`, `"beans": []`, `"brand": ""` | leave the member out | Absence is the null. The authoring schema rejects the empty forms; the runtime schema carries them in silence. |
| `"unit": "cc"` | `"unit": "milliliter"` | `cc` is a display spelling of the same unit and is not a wire value. |

## Shapes a table row cannot show

Each pair is a fragment, wrong first.

**A measurement is a point or a window, never both.** `value` excludes `min`
and `max`.

```json
{ "coffee": { "value": 15, "min": 14, "max": 16, "unit": "gram" } }
```
```json
{ "coffee": { "min": 14, "max": 16, "unit": "gram" } }
```

**`custom` gear carries a `label`.** The id names no registry entry, so the
label is all a consumer can show.

```json
{ "brewer": { "id": "custom" } }
```
```json
{ "brewer": { "id": "custom", "label": "Ceramic cone dripper" } }
```

**A yield-basis recipe carries no `water` and no `ratio`.** The shot's
quantity is `yield`.

```json
{ "method": "espresso", "basis": "yield",
  "coffee": { "value": 18, "unit": "gram" },
  "yield": { "value": 36, "unit": "gram" },
  "water": { "value": 36, "unit": "gram" } }
```
```json
{ "method": "espresso", "basis": "yield",
  "coffee": { "value": 18, "unit": "gram" },
  "yield": { "value": 36, "unit": "gram" } }
```

## The self-check before you hand it over

1. Is every field traceable to a sentence in the source? Delete what is not.
2. Is every human-readable string still in the source's language, and does
   every recipe and every bean carry `lang`?
3. Yield-basis recipes: is `basis` present with `yield`, and `water` and
   `ratio` absent? Every other recipe: is `water` or `ratio` present, with the
   printed ratio transcribed rather than computed, and omitted into `notes` where
   the stated masses contradict it?
4. Is every step's kind under `kind`, is every `to_water` an object, and does
   every step carry only `kind`, `at_s`, `to_water`, `instruction` and
   `action_duration_s`?
5. Are `to_water` values non-decreasing, and does the last equal `water` where
   both are stated?
6. Do origin items credit `producers` rather than a singular?
7. Does every gear object carry an `id`, and is every non-registry id the
   literal `custom` with a `label`?
8. Any `null`, empty array, empty string, or zero-valued quantity left?
9. Is `tastings` absent?
10. Did you invent a member name? Only the members the specification defines
    exist, and the authoring schema is what proves it.
