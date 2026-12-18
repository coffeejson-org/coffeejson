# coffeejson-integration

For whoever edits this skill.

## The moment it claims

Someone is bringing CoffeeJSON into a product that is not the format, such as
an app, a service, a site or a script. They decide how their model relates to
the wire document and what they owe before they ship.

Out of scope: changing the format and designing a field. The schema skill owns
both.

The one seam with the schema skill is a missing field. A reader goes to `ext`
first, then to a field-proposal issue, and stops there.

## What each file owns

| File | Owns |
| --- | --- |
| `SKILL.md` | Where truth lives, the done-when for an integration, the pattern table, the route by task, the `ext` route, the hard rules. |
| `references/patterns.md` | The pattern consequences, the carry-raw contract, and where `ext` lands under each pattern. |
| `references/consuming.md` | The import checklist step by step, the twelve failure names, the version gate, and the read side of the transport bindings. |
| `references/producing.md` | The export checklist, the authoring lint, the share link and its fallback page, and the QR choice. |
| `references/sdk-surfaces.md` | The reference SDKs in TypeScript, React, Swift and Python, by install line and exact export, and what to implement from the prose in a language that has none. |
| `references/conformance.md` | The corpora as a test suite, the registry listing, and the update pass when the format moves. |

## Why each line exists

**The pattern table is in `SKILL.md` and not in a reference.** It is the
decision a reader makes before writing any code. A run that reaches the storage
model without making it has made it by default, and the default is direct
mapping, which loses every field the product did not name.

**The pattern choice comes before any code, and done is the corpora.** The first
prevents the default to direct mapping. The second moves completion off the
integrator's own tests, which pass on a reader that two other implementations
would disagree with.

**Member names are checked against the schema, not memory.** A run that
reviews a hand-mapped model judges its shape and takes its member names on
trust, so a model that reads `name` where the format says `title` gets a
design review and keeps its bug. Without the rule, most runs never open the
schema.

**The body says which paths the site serves, and only those.** A run without a
checkout that is told every path is served fetches a schema URL, gets a not
found, and gives up on checking names.

**The hard rules are stated without their reasons.** Each rule names the
reference that carries its mechanism, and the rule is what a run must not miss
while it writes code.

**Each pattern row names what the next format revision costs.** That column is
the argument. Without it the table reads as a taxonomy and a reader picks the
row that sounds most thorough, usually direct mapping.

**The reader's own words are mapped to the table's.** People arrive saying
proxy, or raw CoffeeJSON objects, or my model plus a CoffeeJSON attachment.
`SKILL.md` names each against its row, or the table sends them away.

**The twelve failure names are listed rather than cited.** This is the
deliberate exception to citing the specification. A run has to get the names
exactly right, because an importer that maps them wrong ships a worse error than
none, and a lookup risks a run that invents its own vocabulary. The per-language
spellings stay a citation.

**No fixture or vector count appears anywhere.** Counts are a status and the
corpora grow. The skill names the directories and the vectors file.

## Tuning

Cast the reader by the failure you are seeing. Where a line was cut from
`SKILL.md` because current models do it unprompted, the entry quotes it so it
can go back when that stops holding.

**Builds both directions at once,** meaning it will not ship an importer until
the exporter exists. The body once had an orientation step, *decide your
roles*, that defined consumer and producer from `docs/spec/01-overview.md`,
section Conformance language. `SKILL.md` keeps the clause that importing well
ships on its own.

**Writes a parser per channel,** meaning a link handler and a QR scanner each
get their own decoding. The body once said all four intake channels carry the
identical payload, so a second channel never changes the parser. `consuming.md`
section 1 carries it now.

**Validates against a moving schema,** meaning a build-time check breaks when
the schema moves in a minor. The body once said to pin a copy of the schema
for build-time validation and to read `docs/spec/07-versioning.md`, section How
the format changes. The update pass in `conformance.md` re-pins it now.

**Picks the row that sounds most complete,** meaning direct or generated
mapping for a product that only renders. The table once opened with *read the
row that matches what your product does, not the row that sounds most
complete*, and the reader's-words paragraph opened with *a reader arriving
with other words finds the row here*.

**Rejects an unknown enum value or falls back wrongly,** meaning it has no
fallback rule to hand. The truth table once carried a row sending it to the
index table in `docs/spec/06-vocabularies.md`. The field-meaning row still
covers that chapter.

**Loses the subject,** meaning it treats the format as something other than a
brew and its coffee, or reads "product" too narrowly. The body once opened
with *CoffeeJSON is an open JSON format for a coffee brew and the coffee it
was made from*, and listed the products. The description lists them now.

**Argues with a hard rule,** meaning it treats one as arbitrary and works
around it. The rules once carried their reasons. They live in
`docs/integration-guide.md`, `docs/transport.md`, `docs/spec/02-envelope.md` and
`docs/spec/07-versioning.md`. Put back the
reason for the rule it argues with, not all of them.

**Skips the pattern choice,** meaning it starts hand-mapping fields into a
model before anyone asked which shape the integration takes. Point at the
pattern table by name and ask which row the product is, with the reason.

**Collapses the failures,** meaning the intake reports one generic error for
every rejection. Ask for the mapping table against the twelve names in
`consuming.md`, and for the assertion to run off the scan vectors' own `kind`.

**Validates the wrong direction,** meaning it gates imports on the schema, or
lints emissions against the runtime schema alone. The gate half is
`consuming.md` section 5 and the lint half is `producing.md` section 2. The tell
is a consumer that rejects a document for a vocabulary value.

**Counts characters,** meaning it enforces the size cap on the encoded string,
or inflates fully and measures afterwards. `consuming.md` section 3 carries
both, and the scan vectors catch it if the reader runs them.

**Reaches for the SDK it knows,** meaning it writes TypeScript idioms into a
Swift integration, or invents an export name. `sdk-surfaces.md` names the exact
exports. Ask it to cite the export it is calling, and to read the package's own
README for the signature.

**Designs the field,** meaning a missing concept turns into a schema proposal
inside this skill's run. If the design work is genuinely wanted, that is the
other skill.

**Pads,** meaning it restates the specification back at you. A line that
repeats a chapter is a pointer.

**Ships without the corpora,** meaning it declares the integration done on its
own unit tests. `conformance.md` is the pre-ship gate, and the three corpora
are the only evidence that two implementations will agree.
