---
name: coffeejson-schema
description: Change or check the CoffeeJSON format itself, meaning the JSON Schema, the spec prose, a vocabulary, a registry, or the fixture and recipe corpora. Use when a task would land in the coffeejson repository. A consuming application's own code belongs to the integration skill.
license: Apache-2.0
---

# CoffeeJSON schema work

Work from a checkout of the `coffeejson` repository. Every path below is
relative to its root.

## Where truth lives

| Question | Look in |
| --- | --- |
| Semantics and design principles | `docs/spec/01-overview.md` through `07-versioning.md` |
| What each fixture proves | `fixtures/README.md` tables |
| How a change reaches the format | `CONTRIBUTING.md` |
| Who has implemented the format | `registries/implementations.json` |

## Orient before any schema work

1. **Read the schema fresh.** `docs/schema/coffeejson-1.0.schema.json` is the
   field inventory, and memory of it is stale. The authoring variant beside
   it, `docs/schema/coffeejson-1.0.authoring.schema.json`, is generated from it
   and mirrors every change.
2. **Read the spec chapter that owns the concept.** A recipe field is in
   `03-recipe.md`, a bean field in `04-bean.md`, a tasting field in
   `05-tasting.md`, anything enumerable in `06-vocabularies.md`.
3. **Check the record.** `CHANGELOG.md` for what shipped.
   `docs/spec/07-versioning.md`, section Reserved extensions, for concepts
   already named with a stated scope. Closed issues and closed pull requests
   for proposals the format has already answered. Cite what you find.
4. **Check the policy.** `docs/spec/07-versioning.md`, section How the format
   changes.
5. **Run the harness.** `pnpm install` then `pnpm test`. Report a red base
   before you add to it.

You are oriented when you can cite the schema lines, the owning chapter and
the record you checked, and you know whether the base is green.

## Route by task

### 1. Validate, meaning is the schema sound

Read `references/validation.md`.

Done when the harness result is reported and every convention-lint item has
been checked, with the findings ranked. Report, and fix only when asked.

### 2. Design a change, meaning add, rename, reshape or reduce

Read `references/design-principles.md` for the house style and
`references/change-checklist.md` for the procedure.

Done when you have delivered a recommendation with the rationale per lens, a
concrete JSON shape, example instances, and a **Decisions** table for every
genuine fork.

The strongest proposal for a new field is one already running under `ext` in a
real application. See `CONTRIBUTING.md`, section Proposing a field, and
`docs/spec/07-versioning.md`, section Reserved extensions.

### 3. Land a decided change

Read `references/landing-workflow.md`. The route depends on the change.
`CONTRIBUTING.md` opens with the routes.

Done when the pull request holds the change on a green harness.

## Hard rules

- **Every schema change lands with matching spec prose and a fixture that
  exercises it.** Commit only on a green harness.
- **The prose specification is authoritative.** Where the schema and the prose
  disagree, the schema is the bug. Flag it, and propose the fix.
- **A consumer supplies evidence, never a constraint.** A field report saying
  the format cannot express something real is an argument. An application's
  model, storage, release schedule or convenience is not.
- **A new member is optional.** A new required field breaks every document
  that exists.
- **Absence is the null.** A value the producer does not have is a key it does
  not emit, and no member carries `null`.
- **The schema `$id` stays put.** It names the major line. The `coffeejson`
  version string moves with each minor, so read the current one from
  `CHANGELOG.md`.
- **You recommend, a maintainer decides.** A genuine fork, meaning two
  defensible shapes, a scope call or a removal, goes in a Decisions table in
  the issue or the pull request description, with the options, their
  trade-offs and your favorite.
