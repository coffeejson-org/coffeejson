# Source rules

Each rule below exists because the alternative produced a document that cited
a page which did not say what the document said.

## One document, one source

A CoffeeJSON document transcribed from a publication is a reading of **that
publication**. `based_on` names it, and every number in the document has to be
findable on that page.

- **Two sources that disagree are two documents.** A roaster's own brew guide
  and a machine maker's adapted profile for the same coffee state different
  numbers on purpose. Merging them produces a schedule neither party
  published, attributed to one of them.
- **A first-party source is the only kind worth transcribing.** The creator's
  own video or description, the roaster's own page, the platform's own profile
  page. Aggregators contradict each other, and nothing there settles it.
- **If the first-party source is unreachable, the document waits.** A
  half-remembered recipe is not a source.

## Only what the source states

Almost every field is optional. The envelope needs `coffeejson` and one
non-empty collection, a recipe needs `title` and `coffee`, and an object you
choose to emit needs the members that make it mean anything, meaning a gear
`id`, a party `name`, a filter `material`, an addition `type`, a measurement's
`unit`. Everything else can be left out, and omission is almost always the
right answer to a gap.

- Do not estimate a dose, infer a temperature from a method, compute a ratio
  the page did not print, or invent a pour schedule.
- Do not copy a value from another coffee, another guide, or your own
  knowledge of how this method is usually brewed.
- Do not mark `recommended` unless the source presents the recipe as its
  recommendation for that coffee.
- Where a reading is ambiguous, take the most literal one and add nothing.

**Absence is the null.** `null`, `[]`, `""` and a zero-valued quantity are all
wrong. The member is simply not written. The authoring schema rejects the
empty forms, and `docs/spec/03-recipe.md` states which values are strictly
positive.

## Claims are preserved, pointers are normalized

A **claim** is what the source says about the coffee or the brew. It is
carried in the source's own terms. A `drying_method` of `dehumidifier` stays
`dehumidifier` even though `mechanical` looks tidier, because the roaster made
the narrower claim and the format's free strings exist to hold it.

A **pointer** is a citation. `bean.url`, `recipe.based_on`, `author.url`,
`roaster.url` and `images` are references, not facts about the coffee
(`docs/spec/04-bean.md`, section Provenance tiers within Bean). They should
resolve to the thing they name.

**Dropping a URL parameter is a normalization, and it needs evidence.** A
parameter is only droppable when the URL without it demonstrably resolves to
the same page. Never infer that from the parameter's name: a query key that
looks like a shopping state is often the product identifier itself, and a
video identifier routinely rides in one. The failure is silent, because the
pruned URL still looks valid. When you cannot verify the drop, leave the
parameter alone.

## Language

- **Keep the source's language in every human-readable string.** Titles,
  instructions, notes, descriptions, tasting notes, gear labels, region names,
  harvest periods, grinder settings.
- **Only the format's tokens are English.** Enum values, unit identifiers,
  registry slugs and ISO country codes.
- **Do not transliterate.** A katakana varietal stays in katakana. The
  varietal registry's alias map lets a consumer filtering for Geisha find
  `ゲイシャ`. A transliteration cannot be undone.
- **`lang` goes on every entity carrying human text**, as a well-formed BCP-47
  tag.

## When a publisher's own surfaces disagree

**One page contradicting itself.** The labelled field wins and the prose ships
verbatim in `description`. Both claims stay visible, and the divergence is
recorded.

**Two language surfaces from the same publisher.** The **original language
wins**, because a translation is downstream of the thing it translates. That
is not a rule about which language, but about which came first: for a US
roaster with a Japanese page, English is the original. Cite the surface the
numbers came from in `based_on`, because a document must match the page it
cites, and then check whether any other field, `date_published` in
particular, was taken from the surface you just stopped citing.

Where the publisher writes both languages themselves, the second belongs in
`localizations` rather than being dropped (`docs/spec/03-recipe.md`, section
Localizations). Only the publisher's own translation.

**A page with visible placeholder content whose labelled fields contradict
each other.** Skip it, and record why. Such a page is unfinished. Deciding
which half is real would be authoring, and a wrong document costs the
credibility of every document beside it.

An ordinary disagreement between two real claims is the first case above, and
there the labelled field wins.

## Recording a divergence

Where a document carries one side of a disagreement, say so in recipe `notes`,
in the source's language, as a fact about the source rather than an opinion
about which is right.

Never reconcile a divergence by averaging, by choosing the number that looks
more plausible, or by silently taking the fuller one without saying so.

## Two traps that look like data

**A roast number on a scale the source does not name.** `roast_agtron` carries
a value on the Agtron Gourmet scale and nothing else
(`docs/spec/04-bean.md`, section Roast level and Agtron). A house dial often
falls inside 0 to 100 and so validates. Emit `roast_level` from the roaster's
own label, leave their figure in `description` in their words, and drop the
number.

**A brew block that belongs to the site rather than to the bag.** Many roaster
sites print the same default brew table on every product page. Transcribed
beside a specific coffee it becomes that coffee's recipe, which the roaster
never claimed. The check is one comparison: look at a second product from the
same publisher. Identical numbers mean a site-wide table, and the recipe
belongs to the roaster's guide page instead, never co-located with a bean. Ask
whoever brings you the source for two or three products from a publisher you
have not transcribed before.

## Attribution posture

- `author` and `based_on` make a transcription honest.
