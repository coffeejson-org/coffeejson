# The brew, its quantities, and its steps

`docs/spec/03-recipe.md` is normative for all of it.

## Every quantity is an object

```json
{ "value": 250, "unit": "gram" }
```
```json
{ "min": 92, "max": 94, "unit": "celsius" }
```

- Before you write a `unit`, read `docs/spec/06-vocabularies.md`, section
  Units.
- Durations are bare numbers of seconds. A guide's 1:30 is `90`.

## Units the source did not use

**A volume printed as a cup size is not `water`.** "For one cup (120 mL)" says
how much coffee you get, not how much water you pour. Leave it in prose.

**Never convert between mass and volume.** A page that prints 250 g is `gram`
and a page that prints 250 mL is `milliliter`. A reader counts 1 mL of brew
water as 1 g. The document still states what the page printed.

**Never convert Celsius to Fahrenheit or back.** 93 C stays `celsius`.

**A US customary volume of water is a different matter**, because those units
are exactly defined against the milliliter: 1 US cup is 236.588 mL, 1 US fluid
ounce is 29.5735 mL, 1 tablespoon is 14.7868 mL. Restate one for water only. A
source stating fluid ounces states a volume and emits `milliliter`.

**A volume of ground coffee is not convertible at all.** Grounds have no fixed
density. A dose given only in scoops or tablespoons is a dose the document
does not carry.

## Stated windows

Where the guide prints a range or one bound, read `docs/spec/03-recipe.md`,
section Stated windows.

- Never invent a midpoint. A printed range is `min` and `max`.
- The whole brew's time as a range is `finish_window_s`, not `finish_s`.

## The basis switch

**Water basis**, meaning `basis` absent or `"water"`. Every filter, immersion,
AeroPress, French press, moka, cold brew, siphon, cezve, drip and capsule
guide. The recipe states `water` **or** `ratio`, and `coffee` is already
required, so either one fixes the other. Many guides publish a dose and a
ratio with no total, and that is a complete recipe. `yield` may also state the
beverage out.

**Yield basis**, meaning `basis: "yield"`. An espresso guide, or any guide
stated as beverage out rather than water in. `yield` is required, and `water`
and `ratio` are forbidden and rejected by the schema. Omitting `basis` on an
espresso recipe is the common failure. The document then claims to be water
basis and a `water` it does not have is demanded.

Where the guide states the machine, the pressure or the steps of a shot, read
`docs/spec/03-recipe.md`, section Espresso. The shot time is `finish_s`, or
`finish_window_s` where the guide prints a window.

## Ratio

`ratio` is a bare dimensionless number, water divided by coffee by mass. A
printed 1:16 is `16`.

- **A printed ratio is a stated quantity like the dose.** Transcribe it unless
  the stated masses contradict it. If they do, omit `ratio` and put the printed
  figure in `notes`. A rounded figure contradicts them too: 500 g over 35 g is
  14.3, so a printed 1:14 goes in `notes`.
- **Never compute one.** A consumer derives a missing ratio itself, and a
  computed ratio in the document asserts that the source printed it.
- A ratio printed beside water by **volume** is transcribed like any other. A
  reader counts 1 mL as 1 g, so a printed 1:15 beside 15 g and 225 mL stands,
  and the contradiction check above runs on that count.
- A ratio is often what couples two windows. A press guide stating 25 to 45 g
  of coffee to 375 to 675 g of water states one ratio of 15 across the range,
  and `ratio` is the only field that says so.

## Water that the guide splits

A bypass poured into the carafe, a dilution, water added to the finished cup.

- Every non-brew water is its own `additions` entry, with `type: "water"`.
- Never add a bypass figure into `water`, and never drop `water` because the
  page split it. A stated total, a pour instruction or a step's cumulative
  target each counts as a printed brew figure.

## Additions

Where the guide adds a liquid, read `docs/spec/03-recipe.md`, section Addition
object. Ice listed without a mass is still an `ice` addition, and it marks the
recipe iced.

- Additions never change `water` or `ratio`, which describe the brew and not
  the finished drink, and they never require or forbid a basis.

## Steps

An ordered array whose order is the brew order. A step has exactly five
members and no others.

```json
{ "kind": "pour", "at_s": 30, "to_water": { "value": 150, "unit": "gram" },
  "instruction": "pour in slow spirals", "action_duration_s": 10 }
```

**`kind`** values are in `docs/spec/06-vocabularies.md`, section Step `kind`.

**`at_s`** is a clock reading. Absent means user-paced.

**`to_water`** is cumulative. Only steps that move brew water carry it, so a
filter rinse or a preheat has none.

**`instruction`** is one line of prose, in the source's language.

There is no `finish_s`, `time`, `water` or `temperature` on a step.
`finish_s` belongs to the recipe.

### The derived-label rule

Where the source names a step, read `docs/spec/03-recipe.md`, section The
derived-label rule, before you write `label`.

### What the schedule should look like

Across the steps that carry them, `at_s` and `to_water` are non-decreasing in
array order. Where a source disagrees with itself, keep the source's numbers
and record the divergence in `notes`. Do not reorder steps to repair a schedule, and do not
adjust a number to make the arithmetic close.

Where both are stated, the last `to_water` equals `water`.
