# Mapping the source's words onto the format's

`docs/spec/06-vocabularies.md` is the single home for every controlled
vocabulary and is normative.

## The fallback ladder

When the source's word is not a value in a closed enum, read its fallback in
`docs/spec/06-vocabularies.md`, section Index. If the enum you are looking at
has no `other`, do not guess.

## Choosing between the fallback and omission

- **`other` says the concept is present and not one of the listed values.**
  Correct for a method the list does not name, or a step kind it has no id
  for.
- **Omission says nothing.** Correct when the fallback would say less than the
  source did while looking like a positive claim.

Prefer omission whenever `other` would be read as a claim.

## Method is not the device

`method` is the brewing technique. The device is `brewer`.

- A V60, a Kalita or an Origami guide is `pour_over` with the device in
  `brewer`.
- An AeroPress guide is `aeropress`, and an AeroPress used as an immersion
  steep is still `aeropress` unless the source frames it otherwise.

## Process is a list, at both levels

Where the source states two processes, a blend's processes, or a process name
of its own, read `docs/spec/04-bean.md`, section Processes are a set, and the
`process` table in `docs/spec/06-vocabularies.md`.

## Roast level

Map the roaster's own **label** to the nearest of `light`, `light_medium`,
`medium`, `medium_dark`, `dark`, `extra_dark`.

Never invent a level the source does not imply. Where the roaster states no
level at all, the field is absent.

`roast_agtron` is a separate and stricter matter, covered in
`references/source-rules.md`.

## Gear

A gear `id` has two options, and no third.

- **A registered slug** from `registries/gear.json` when the product is
  clearly the one the entry names. An entry names a product at the granularity
  a source names it, meaning the family rather than its sizes, materials or
  generations. What the source prints beyond the family, such as a size or a
  material, goes in `variant`. Leave `brand` and `model` out, because the
  authoring check rejects them beside a slug the registry carries. Write
  `label` too: the source's own name for it, or the entry's `label` when the
  source gives none.
- **`id: "custom"` plus a `label`.** The escape hatch, and it always works.

**Never invent a slug.** A guessed id validates, because the grammar is just
kebab case, and then matches nothing anywhere. **Never guess a `model`.** A
source that names the brewer without its size states no model.

To add a slug to the registry, read `CONTRIBUTING.md`, section Registry entries.

## Varietals

An array of the source's own values. A registry maps aliases and breeding
codes to a canonical name, and a producer should emit a canonical name **when
it knows one**.

The document keeps the source's value.

## Country and region

**Never invent a country to satisfy the recommendation that an item carries
one.** Dropping a blend's component instead turns two components into a single
origin. Record what the source states, usually `region` alone
(`docs/spec/04-bean.md`, section OriginItem object).

## The open registries with no rejection

For `additions[].type` and a party's `role`, use a recommended value where it
applies, and the source's own word otherwise. Omit `role` when the source does
not label the party.

## Free strings stay free

For `drying_method` and `certifications`, carry the source's word, in snake case
where it reads naturally as a token, and never normalize a narrower claim into
a broader one. `grind.setting`, `harvest_time` and every descriptor must not be
tokenized.
