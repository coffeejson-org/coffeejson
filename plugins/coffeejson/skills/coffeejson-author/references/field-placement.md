# Where each fact lands

Getting a fact into the wrong member is the quiet failure, because the
document still validates.

## The three tiers

`docs/spec/01-overview.md`, section Design principles, principle 1, defines
them. Where a fact fits none of the three, principle 4 there decides it.

**A descriptor is never promoted to a claim**, and must never be merged with
another source's descriptors.

## Bean or recipe

One page usually states both. The split does not follow the page's layout, it
follows what the fact is about.

**The coffee's identity is a bean.** Where the table below has no row for a
fact about the coffee, read `docs/spec/04-bean.md`, section Fields.

**The brew's parameters are a recipe.** Where it has no row for a fact about
the brew, read `docs/spec/03-recipe.md`, section Fields.

- **A recipe carries nothing about the coffee**, even when the brew guide is
  printed on the bag's own page.
- **Co-locate a bean only when the same source states the bean facts.**
  Pulling the bean's origin from a different page breaks the single-source
  rule.
- Where a document carries several beans, read `docs/spec/02-envelope.md`,
  section Association (explicit reference).

## The four provenance surfaces

Before you credit anyone, read `docs/spec/03-recipe.md`, section Attribution,
for `author`, `based_on` and `generator`. `bean.roaster` is who roasted the
coffee.

- **A roaster publishing a guide is not automatically its author.** Credit
  `author` when the source names who devised the method. When the roaster
  presents it as their own method, they are the author, as an organization.

## The Party shape

Before you write an `author`, a `roaster` or a `producers` entry, read
`docs/spec/03-recipe.md`, section Party object.

## A fact-to-member table

| The source says | It lands in |
| --- | --- |
| The roaster's paragraph about the coffee | `bean.description`, verbatim, in the source's language |
| Tasting notes on the bag | `bean.roaster_notes`, one array entry per note |
| The roaster's own scale name, for example a house roast tier | `bean.description`, in their words. `bean.roast_level` carries the comparable category |
| A named roasting machine | `bean.production_roaster`, as printed |
| How long to rest the coffee before brewing | `bean.rest_days`, with the bounds the roaster stated and nothing inferred from the other end |
| The date the coffee was roasted | `bean.roast_date` |
| The date the guide was published | `recipe.date_published` |
| A drying method, for example raised bed or patio | `bean.drying_method`, a free string in the source's word |
| Organic, fair trade, or another stated claim | `bean.certifications`, a free string, never presented as an audit |
| Developed for espresso, or for filter | `bean.preferred_extraction` |
| Whole bean, ground, pod, drip bag | `bean.form` |
| A blend the page describes without naming its components | `bean.origin` as `{ "type": "blend" }`, with no `items` |
| A component's share of a blend | that item's `percentage`, only when stated |
| The growing region, at whatever granularity | that item's `region`, even when no country is named |
| A grinder dial setting, in the grinder's own units | `recipe.grind.setting`, free text exactly as written |
| A qualitative coarseness like medium-fine | `recipe.grind.size`, as the enum's `medium_fine` |
| Microns | `recipe.grind.microns_approx`, only when the source gives microns |
| The filter the guide calls for | `recipe.filter`, with `material` and the source's name in `label` |
| Rinse the filter | a `prep` step, not a filter property |
| Character, tips or troubleshooting for the whole brew | `recipe.notes` |
| A one-sentence summary of the guide | `recipe.description` |
| Ice, milk, or bypass water | `recipe.additions`, one entry each |
| A publisher's own second-language version of the same text | `localizations`, keyed by BCP-47 tag |

## What a published page cannot state

**`tastings`.** A tasting is one cup for one drinker on one occasion, which a
published page never states. A roaster's tasting notes are
`bean.roaster_notes`, and the two must never be merged.
