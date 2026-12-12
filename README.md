<!-- Two files rather than one SVG, because GitHub strips the media query an
     adaptive SVG would need. -->
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="apps/site/public/mark-on-dark.png">
  <img src="apps/site/public/mark.png" alt="" width="76" height="76">
</picture>

# CoffeeJSON

**Coffee recipes as data, not screenshots.**

[![npm version](https://img.shields.io/npm/v/@coffeejson/core?label=npm)](https://www.npmjs.com/package/@coffeejson/core)
[![PyPI version](https://img.shields.io/pypi/v/coffeejson?label=pypi)](https://pypi.org/project/coffeejson/)
[![Swift version](https://img.shields.io/github/v/tag/coffeejson-org/coffeejson-swift?label=swift)](https://github.com/coffeejson-org/coffeejson-swift)
[![CI status](https://github.com/coffeejson-org/coffeejson/actions/workflows/validate.yml/badge.svg?branch=main)](https://github.com/coffeejson-org/coffeejson/actions/workflows/validate.yml)

CoffeeJSON is an open JSON format for coffee recipes, beans, and tastings.
Write a recipe in one app and open it in another, as a file, a share link, or a
QR code, and it arrives intact: dose, water, temperature, grind, and pour
schedule, in the reader's own units and language. Small enough to fit inside a
QR code. Public domain.

- **Status:** 1.3, early ([what you can rely on today](docs/spec/07-versioning.md#what-you-can-rely-on-today)). Implementations and field reports wanted.
- **Start:** the [quickstart](docs/quickstart.md) installs, writes and validates one document.
- **Data:** a [coffee gear database](https://coffeejson.org/gear/) (grinders, brewers, scales, kettles) and a list of [coffee variety names](https://coffeejson.org/varietals/), each one JSON file under CC0. Both are useful without the format.
- **Spec:** [`docs/`](docs/README.md) · **Schema:** [`docs/schema/coffeejson-1.0.schema.json`](docs/schema/coffeejson-1.0.schema.json) · **Site:** [coffeejson.org](https://coffeejson.org)

A small recipe document — a title and two measurements:

```json
{
  "coffeejson": "1.3",
  "recipes": [
    {
      "title": "Everyday V60",
      "coffee": { "value": 15,  "unit": "gram" },
      "water":  { "value": 250, "unit": "gram" }
    }
  ]
}
```

A document can carry three kinds of entity: **`recipes`** (dose, water, ratio,
temperature, grind, timed steps), **`beans`** (origin, process, varietal,
altitude, roast, roaster notes), and **`tastings`** (cup rating, perceived
extraction and strength, flavor descriptors, measured dissolved solids and
beverage mass). Every field keeps **fact**, **claim**, and **opinion** apart ([Overview § Design principles](docs/spec/01-overview.md#design-principles)).

## In this repository

- [`docs/`](docs/README.md) — the specification, the transport binding, and the guides.
- [`spec/`](spec/) — each release of the specification from 1.2.0 on, frozen.
- [`fixtures/`](fixtures/README.md) — the conformance corpus: valid documents, and invalid ones that each break a single rule.
- [`recipes/`](recipes/README.md) — the recipe corpus: documents transcribed from roasters' own pages and guides.
- [`registries/`](registries/) — gear, varietals, addition types, producer roles, and the self-declared implementations registry.
- [`plugins/coffeejson`](plugins/coffeejson/README.md) — agent skills: changing the format, adding it to a product, turning a published source into a document.
- [`packages/core`](packages/core/README.md) — the TypeScript SDK, and an element that shows a document on a web page: `npm install @coffeejson/core` (or `pnpm add`, `bun add`).
- [`packages/react`](packages/react/README.md) — the React components: `npm install @coffeejson/react @coffeejson/core` (or `pnpm add`, `bun add`).
- [`packages/cli`](packages/cli/README.md) — the command line: `npx @coffeejson/cli` (or `pnpm dlx`, `bunx`).

In their own repositories:

- [`coffeejson-python`](https://github.com/coffeejson-org/coffeejson-python) — Python: `pip install coffeejson` (or `uv add`).
- [`coffeejson-swift`](https://github.com/coffeejson-org/coffeejson-swift) — Apple platforms, with Swift Package Manager.

Install the agent skills with `npx skills add coffeejson-org/coffeejson`
([other routes](plugins/coffeejson/README.md#install)).

## Contributing

Field proposals, registry entries, spec-ambiguity reports, and the checks that
gate every change are in [CONTRIBUTING.md](CONTRIBUTING.md).

## License

The **format** is public domain,
[CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/), the
text in [`LICENSE`](LICENSE). It covers the specification prose (`docs/`), its
frozen releases (`spec/`), the JSON Schema (`docs/schema/`),
the conformance fixtures (`fixtures/`), the registries (`registries/`), the
repo's own documentation, and the structure and transcription of the recipe
corpus (`recipes/`). No conditions and no attribution required: embed the
schema, vendor the fixtures, quote the spec.

One carve-out: where a corpus document quotes a roaster's or creator's own
prose, typically a `description` or `roaster_notes` value, that text remains its
source's. It is carried as attributed quotation with a link to the source, and
removed on request ([recipes/README](recipes/README.md#licensing)). The brew
parameters are unprotectable facts.

The **code** is [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0), the
text in [`LICENSE-APACHE`](LICENSE-APACHE), not CC0. `packages/core`,
`packages/react`, `apps/site`, `plugins/` and `tools/` are Apache-2.0, and the
packages carry their own `LICENSE` where they are published. The companion
`coffeejson-swift` and `coffeejson-python` packages are Apache-2.0 on the same
terms.
