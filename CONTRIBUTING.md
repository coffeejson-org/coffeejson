# Contributing to CoffeeJSON

| You want to… | Do this |
| --- | --- |
| Report an ambiguity or error in the spec | Open a **spec ambiguity** issue ([Versioning § Reporting a problem](docs/spec/07-versioning.md#reporting-a-problem)). |
| Propose a new field or vocabulary value | Open a **field proposal** issue. See [Proposing a field](#proposing-a-field). |
| Add a gear slug or varietal alias | A pull request against [`registries/gear.json`](registries/gear.json) / [`registries/varietals.json`](registries/varietals.json). A registry addition bumps no version. See [Registry entries](#registry-entries). |
| List your implementation | A one-line pull request to [`registries/implementations.json`](registries/implementations.json) ([Integration guide § List your implementation](docs/integration-guide.md#list-your-implementation)). |
| Fix an agent skill | A pull request against [`plugins/coffeejson/`](plugins/coffeejson/README.md). Raise `version` in both manifests when the plugin changes. |
| Fix fixtures, tooling, examples, or the site | A pull request; see [Running the checks](#running-the-checks). |

## Ground rules

1. **The prose specification is authoritative.** If the JSON Schema disagrees
   with it, the schema is the bug.
2. **Schema changes are fixture-first.** A schema change lands with a fixture
   that exercises it and the matching prose. `pnpm test` is green on every
   commit.
3. **Additive within a major.** The format changes only as [Versioning § How
   the format changes](docs/spec/07-versioning.md#how-the-format-changes) says.
4. **When in doubt, leave it out.** See
   [Overview § Design principles](docs/spec/01-overview.md#design-principles).

## Proposing a field

**Prove it by consuming it.** Implement the field in a real application first,
under the vendor-extension member
[`ext`](docs/spec/07-versioning.md#reserved-extensions), which is valid today.
The [field-proposal template](.github/ISSUE_TEMPLATE/field-proposal.yml) states
the bar a field clears to enter the core schema. Accepted fields ship in the
next **minor**. Larger entities stage as reserved extensions first.

## Registry entries

Published ids are stable ([Versioning § Registry governance](docs/spec/07-versioning.md#registry-governance)).
A gear entry carries a kebab-case `id`, its `roles`, a `category` if it is a
brewer, a neutral label, and brand/model where unambiguous; a varietal entry
carries the canonical name and the aliases and breeding codes it absorbs.

A change to `registries/gear.json` sets its `version` to the date of the
change, and adds a line under that date in
[`registries/CHANGELOG.md`](registries/CHANGELOG.md). Run the label generator
after each edit and commit its output if it changes. Correcting only a name's
source URL leaves the labels unchanged. `pnpm test` checks for drift.

```
node tools/gen-gear-labels.mjs
```

A label that changes keeps its `id`, and the old label goes first in the
entry's `former_labels`. A `names` entry is the maker's own published name in
that language, with the page that prints it as `source`, never a translation.

## Running the checks

```
pnpm install
pnpm test        # schema, fixtures, corpus, doc examples, parity, doc links, registries, scan vectors, agent skills
pnpm test --verbose   # the same, with a line for every check
pnpm test:all    # the harness plus every workspace suite
pnpm check       # format and lint the code, writing the fixes
pnpm check:ci    # the same, read-only — what CI runs
```

`pnpm validate:doc path/to/document.json` checks a document, or several at once,
against the runtime schema. Add `--authoring` to lint against the strict one. CI runs the same
commands on every pull request.

[Biome](https://biomejs.dev) formats and lints the code, configured in
`biome.json`. **The formatter does not touch documents.** `fixtures/`,
`recipes/`, `registries/` and `docs/schema/` are written by hand in a house style
a formatter cannot express: leaf objects stay on one line, and key order is
meaningful. Biome lints them for JSON errors and leaves their shape alone.
Two-space indent and a trailing newline are the only conventions they follow.

**Nothing edits `spec/`.** Each release there is frozen, and `pnpm test` fails
on a changed byte ([Versioning § Released
versions](docs/spec/07-versioning.md#released-versions)).

## Licensing

Contributions follow the repository's licensing by kind
([README § License](README.md#license)), inbound = outbound (§5). No CLA.
