# coffeejson-author

For whoever edits this skill.

## The moment it claims

Someone has a source in front of them and needs a CoffeeJSON document out of
it.

## Where it sits between the other two

The integration skill's producing side is a **program's exporter**, emitting
documents from data the program already holds.

The seam with the integration skill is the emit-lint-fix loop, which both
need. This skill states the loop and the two schemas because a run cannot
finish without them, and stops there. Anything about a build pipeline, a share
link, an import gate or a storage model is a pointer to the integration skill.

A concept the format cannot carry routes to `ext` when the document is the
author's own, then to a field-proposal issue, and stops. A corpus document
carries no `ext` at all.

## What each file owns

| File | Owns |
| --- | --- |
| `SKILL.md` | The transcriber posture and its done-when, the authoring-schema line, the source rules in short form, the route by task, the hard rules. |
| `references/source-rules.md` | Single-source fidelity, the divergence cases and their tiebreaks, pointers against claims, the two traps that look like data, and the attribution posture. |
| `references/field-placement.md` | The provenance tiers, the bean and recipe split, the four provenance surfaces, the Party shape, and a fact-to-member table. |
| `references/brew-and-steps.md` | Quantities and units, stated windows, the `basis` switch, ratio, split water, additions, and the step model. |
| `references/vocabulary-mapping.md` | The fallback ladder, when to omit, the method, process and roast choices, gear and the escape hatch. |
| `references/mistakes.md` | What the site's page for agents does not cover, as a wrong, right and why table, plus the self-check. |
| `references/validating.md` | The authoring lint, the commands, what a validator cannot catch, and the corpus pull request. |

## Why each line exists

**The posture is stated before any field is.** A run that has not accepted
*transcriber, not author* fills a gap the first time it meets one, and every
later rule then argues with a decision already made.

**The source rules are in `SKILL.md`, not only in a reference.** They decide
the calls a run makes while writing, and a run that reaches a contradiction
without having read them resolves it by picking the more plausible number.

**Absence is stated three times.** In the opening posture, in the source
rules, and in the mistakes table. It is the most common failure and the only one a
validator can catch on the way out, so repetition here is cheaper than a
document that invented a temperature.

**The schema to validate against is the one line left of the loop.** Reading,
emitting, validating and fixing is what a current model does unprompted. Which
schema it validates against is not: the runtime schema is the one it finds
first, and it passes a misspelled key in silence.

**No example document or fragment appears in the skill.** An example is a copy
of the schema's shape. It goes stale on every format move. The site's page
for agents carries the wrong and right pairs, generated and validated upstream
on every push, so the truth table and the hard rules name the pairs and point
there.

**The source rules and hard rules are stated without their reasons.**
`source-rules.md` and `mistakes.md` carry each rule with the failure behind it.
A run needs the rule while it writes and the reason when it is tempted to
break one.

**The mistakes table cites the published page rather than restating it.** The
page is validated in continuous integration, so its examples cannot drift, and
a second copy here would.

**The stale shapes are in the table on purpose.** A scalar `process` and a
bare `roaster` string were valid once. A model carries them from wherever it
learned the format, and both now fail. Naming them as wrong is worth more than
naming the current shape a second time.

**The roast-number rule is stated with its mechanism.** *Do not emit a house
Agtron number* reads as pedantry until the reader knows the number often falls
inside the valid range and so validates. Without the mechanism the rule is the
first one a run talks itself out of.

**The control check is framed as a request, not a fetch.** The skill does not fetch, so the check is a comparison to make and something to
ask the person who brings the source for.

**No consumer, roaster or publication is named.** The examples are shapes, not
sources. A rule stated as one roaster's behavior dates badly. The same rule
stated as a shape of page does not.

**The body says which paths the site serves, and only those.** A run without a
checkout that is told every path is served fetches a schema URL, gets a not
found, and stops checking member names.

## Tuning

Where a line was cut from `SKILL.md` because current models do it unprompted,
the entry quotes it so it can go back when that stops holding.

**Writes before it has read,** meaning it starts emitting at the first stated
fact and misses a later surface that contradicts it. The body once carried the
loop as four numbered steps: read the source once, end to end, before writing
anything; emit; validate against the authoring schema; fix and validate again.

**Fetches the page,** meaning it goes to the address instead of working from
the text it was handed. The body once said the source text arrives with the
task, so fetching it is out of scope. The first half remains; restore the
second.

**Builds the importer,** meaning a transcription turns into share links or a
storage model. The body once said an application's importer, exporter, share
link or storage model is the integration skill's. The description now carries
the seam.

**Loads the whole specification,** meaning it reaches for everything at once
when one chapter would do. The truth table once offered `/llms-full.txt` for
the times a run needs all of it in one context. It went because
`https://coffeejson.org/llms.txt` indexes every served chapter.

**Keeps a commercial fact,** meaning price, stock, bag size or a cup score
lands somewhere in the document. The body once stated the test from
`docs/spec/01-overview.md`, principle 4. It also sorted the losers by kind and
told a corpus transcriber to hand what the format could not carry to whoever
maintains the format.

**Argues with a source rule or a hard rule,** meaning it treats one as
fussiness and works around it. The rules once carried their reasons, and the
references hold them now. The body also said the specification is right
wherever it and the skill disagree, and that the source rules decide most of
the hard calls. Put back the reason for the rule it argues with, not all of
them.

**Authors,** meaning it fills a gap the source left. A temperature that
matches the method, a ratio computed from the dose and the total, a step
schedule smoothed into round numbers. Point at *only what the source states*
and ask it to name the sentence behind each field, deleting what has none.

**Merges,** meaning it reconciles two sources, or two surfaces of one, into a
document that cites one of them. Ask which page each number came from. `source-rules.md` has the
divergence cases.

**Translates,** meaning the roaster's paragraph comes back in English, or a
katakana varietal comes back in Latin script. `source-rules.md` has both, and
the second is the subtler one because it looks like normalization.

**Carries a stale shape,** meaning a scalar `process`, a bare `roaster`
string, or a singular `producer`. It learned the format somewhere older than
the current schema. The authoring schema catches all three, so the fix is to
make it run the lint before it hands anything over.

**Skips the lint,** meaning it presents a document as finished without
validating. Ask which schema it ran and what the output was. The authoring
schema, not the runtime one, and the difference is in `validating.md`.

**Guesses a slug,** meaning a plausible kebab-case gear id that is in no
registry. The answer is always `custom` plus a label.

**Puts the coffee in the recipe,** meaning `roaster` or `roast_level` or
`origin` on a recipe because the page printed them together.
`field-placement.md` has the split, and the tell is a recipe carrying a `url`.

**Emits `tastings`,** meaning it reads the roaster's tasting notes as a cup
evaluation. A page states no drinker and no occasion. The notes are
`roaster_notes`.

**Pads,** meaning it restates the specification back at you. A line that
repeats a chapter is a pointer.
