<!-- Two files rather than one SVG, because GitHub strips the media query an
     adaptive SVG would need. -->
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="apps/site/public/mark-on-dark.png">
  <img src="apps/site/public/mark.png" alt="" width="76" height="76">
</picture>

# CoffeeJSON

**Coffee recipes as data, not screenshots.**

CoffeeJSON is an open JSON format for a brew and the coffee it was made from.
Write a recipe in one app and open it in another — as a file, a share link, or
a QR code — and it arrives intact: dose, water, temperature, grind, and the
pour schedule, in the reader's own units and language. Small enough to fit
inside a QR code. Public domain.

- **Status:** 1.1, early — settled in shape; minors add and correct, and breaks wait for a major ([what you can rely on today](docs/spec/07-versioning.md#what-you-can-rely-on-today)). Implementations and field reports wanted.
- **Spec:** [`docs/`](docs/README.md) · **Schema:** [`docs/schema/coffeejson-1.0.schema.json`](docs/schema/coffeejson-1.0.schema.json) · **Site:** [coffeejson.org](https://coffeejson.org)

The smallest valid document — a title and the two required measurements:

```json
{
  "coffeejson": "1.1",
  "recipes": [
    {
      "title": "Everyday V60",
      "coffee": { "value": 15,  "unit": "gram" },
      "water":  { "value": 250, "unit": "gram" }
    }
  ]
}
```

A document carries two entities, kept distinct: **`recipes`** (dose, water,
ratio, temperature, grind, timed steps) and **`beans`** (origin, process,
varietal, altitude, roast, roaster notes). Every field keeps measured **fact**,
declared **claim**, and attributed **opinion** apart
([Overview § Design principles](docs/spec/01-overview.md#design-principles)).

## In this repository

- [`docs/`](docs/README.md) — the specification, the transport binding, and the guides.
- [`fixtures/`](fixtures/README.md) — the conformance corpus: valid documents, and invalid ones that each break a single rule.
- [`recipes/`](recipes/README.md) — the recipe corpus: documents transcribed from roasters' own pages and guides.
- [`registries/`](registries/) — gear, varietals, addition types, producer roles, and the self-declared implementations registry.
- [`plugins/coffeejson`](plugins/coffeejson/README.md) — agent skills: changing the format, adding it to a product, turning a published source into a document.
- [`packages/core`](packages/core/README.md) · [`packages/react`](packages/react/README.md) — the TypeScript SDKs (`@coffeejson/core`, `@coffeejson/react`). Apple platforms: `coffeejson-swift`. Python: `coffeejson-python`.

`pnpm test` validates every fixture, every corpus document, and every complete
JSON example in the docs against the schema.

Agent skills install with `npx skills add coffeejson-org/coffeejson`, or as a
Claude Code plugin ([all the routes](plugins/coffeejson/README.md#install)).

## Contributing

Field proposals, registry entries, spec-ambiguity reports, and the checks that
gate every change are in [CONTRIBUTING.md](CONTRIBUTING.md).

## License

CoffeeJSON is released under two licenses, each covering what it is right for.
The full texts are [`LICENSE`](LICENSE) and [`LICENSE-APACHE`](LICENSE-APACHE);
this section says which covers what.

The **format** is public domain,
[CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/), the
text in [`LICENSE`](LICENSE). This covers the specification prose (`docs/`), the
JSON Schema (`docs/schema/`), the conformance fixtures (`fixtures/`), the
registries (`registries/`), the repo's own documentation, and the structure and
transcription of the recipe corpus (`recipes/`). No conditions and no
attribution required: embed the schema, vendor the fixtures, quote the spec.

One carve-out, stated because it is not ours to waive: where a corpus document
quotes a roaster's or creator's own prose — typically a `description` or
`roaster_notes` value — that text remains its source's. It is carried as
attributed quotation with a link to the source, and removed on request
([recipes/README](recipes/README.md#licensing)). The brew parameters themselves
are unprotectable facts; the structuring around them is ours and is dedicated
under CC0.

The **code** is [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0), the
text in [`LICENSE-APACHE`](LICENSE-APACHE), not CC0. `packages/core`,
`packages/react`, `apps/site`, `plugins/` and `tools/` are Apache-2.0, and the
packages carry their own `LICENSE` where they are published. The companion
`coffeejson-swift` and `coffeejson-python` packages are Apache-2.0 on the same
terms.
