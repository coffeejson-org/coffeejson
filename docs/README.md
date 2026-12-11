# CoffeeJSON documentation

The normative specification, the transport binding, and the guides that apply
them. Where a guide, an example, or the JSON Schema disagrees with the
specification prose, the prose wins.

## Specification

1. [**Overview**](spec/01-overview.md) — scope, the three entities, design
   principles, and the conformance language (MUST / SHOULD / MAY).
2. [**Document envelope**](spec/02-envelope.md) — the `coffeejson` version
   marker plus the `beans`, `recipes`, and `tastings` collections.
3. [**Recipe**](spec/03-recipe.md) — the brew-parameters entity: Measurement,
   Gear, Grind, and Step.
4. [**Bean**](spec/04-bean.md) — the coffee-identity entity: Origin,
   OriginItem, process, varietals, and roast attributes.
5. [**Tasting**](spec/05-tasting.md) — how a brewed cup turned out: attributed
   impression and instrument reading, kept apart.
6. [**Vocabularies & registries**](spec/06-vocabularies.md) — every controlled
   vocabulary, the two open registries (gear, varietals), and the fallback
   rules.
7. [**Versioning & conformance**](spec/07-versioning.md) — versioning, media
   type, conformance targets, registry governance.

## Transport binding

- [**Transport**](transport.md) — a document as a file, a share URL, or a QR
  code. Normative for the binding only. Its share-URL rules are executable as
  [`fixtures/transport/scan-vectors.json`](../fixtures/README.md#transport).

## Guides (non-normative)

- [**Quickstart**](quickstart.md) — install, write and validate one document
  from npm.
- [**Integration guide**](integration-guide.md) — the consumer and producer
  checklists, in build order.

## Schema

- [`schema/coffeejson-1.0.schema.json`](schema/coffeejson-1.0.schema.json) —
  JSON Schema (Draft 2020-12). It permits unknown properties.
- [`schema/coffeejson-1.0.authoring.schema.json`](schema/coffeejson-1.0.authoring.schema.json) —
  the strict, generated producer-lint variant
  ([Integration guide § Lint your output](integration-guide.md#producing--the-export-checklist)).
  Never an import gate.
- [`../spec/`](../spec/) — each release from 1.2.0 on, frozen: both schemas, the
  chapters, and the transport page
  ([Versioning § Released versions](spec/07-versioning.md#released-versions)).
- [`../fixtures/`](../fixtures/README.md) — the conformance corpus.
