# Landing a decided change

Fixture-first, one concern per commit, prose parity always.

## 0. Preflight

- **Know the route.** `CONTRIBUTING.md` decides it. A new field, object or
  vocabulary value starts as a field-proposal issue and only becomes a pull
  request once it is accepted. A documentation fix goes straight to a pull
  request.
- **Confirm the base.** Branch from the default branch unless an open pull
  request holds the work your design assumes. State the base you chose.
- **Work on a branch and open a pull request.** A maintainer merges.

## 1. The fixture-first cycle, per field and per change

The fixture is the failing test. The harness run **before** the schema change
is the evidence that the gap is real.

1. **Write the fixture that proves the gap.**
   - A new **constraint**, meaning a field with rules or a tightened type, gets
     a `fixtures/invalid/` document that violates it and today wrongly
     **passes**, because the open runtime schema accepts unmodeled members.
   - A new **value or relaxation**, meaning an enum value, an opened registry
     or a new optional shape, gets a `fixtures/valid/` document that uses it
     and today wrongly **fails**.
   - Fixture shape is a complete document, meaning `coffeejson` at the
     current minor with `recipes`, `beans` or both. Keep it minimal but
     realistic, with real gear and real coffees, because the corpus doubles as
     documentation.
2. **Run the harness** and confirm the wrong result out loud.
3. **Change the schema,** in `docs/schema/coffeejson-1.0.schema.json`, with a
   description that meets the convention lint in `references/validation.md` section 3.
   Where the change is wording a localization carries, add the new member to
   the localization `$def`. Regenerate the authoring variant rather than
   hand-editing it.
4. **Complete the fixture pair,** meaning the counterpart that exercises the
   happy path, plus any second invalid angle worth pinning, such as a bad
   `format`.
5. **Make the prose-parity pass** of section 2, and name every new key in
   `packages/core/src/types.ts`. The schema-coverage check fails without it.
6. **Run green,** meaning the full harness with zero failures.
7. **Commit** the schema, its prose and its fixtures as one commit, one concern
   per commit. The parity check fails on a schema commit without its prose.

**A rename or a removal inverts the cycle.** Update the schema and every
fixture, example and corpus use in one commit, because the harness enforces the
sweep and a stale use fails. Pin the old shape as rejected in an invalid
fixture only where the old key would now be a silent no-op worth catching in
the authoring lint.

## 2. The prose-parity pass, same commit, never skipped

The harness checks the prose tables against the schema. Touch whatever applies.

| The change touches | Update |
| --- | --- |
| A recipe field | `docs/spec/03-recipe.md`, the field table plus a section where it has rules |
| A bean field | `docs/spec/04-bean.md`, plus its provenance-tier note |
| A tasting field | `docs/spec/05-tasting.md` |
| The envelope or an association rule | `docs/spec/02-envelope.md` |
| Any enum or registry | `docs/spec/06-vocabularies.md`, the index row and the section, with the unknown-value handling stated |
| Provenance semantics or a design principle | `docs/spec/01-overview.md` |
| Conformance, versioning, or the reserved list | `docs/spec/07-versioning.md` |
| The transport binding | `docs/transport.md`, and the scan vectors where the contract changed |
| A consumer or producer obligation | `docs/integration-guide.md`, the import or export checklist |
| Every fixture added | Its one-line row in `fixtures/README.md`, which the harness checks |
| Registry data | `registries/*.json`, a data change with no version bump |
| Anything user-visible | `CHANGELOG.md`, under Unreleased |

Cross-links between spec files are relative. A renamed heading breaks links in
other chapters, so grep for the old anchor after any rename.

## 3. Hygiene, the hard rules

- **The prose wins.** Where your schema change and the prose disagree, the
  prose is the design and the schema is the bug.
- **A pull request states what it changes** and carries the checklist in the
  template, which asks for the fixture and the prose in the same change.

## 4. The pull request description

- **What this changes,** in a sentence or two, linked to its issue.
- **The evidence,** meaning the harness giving the wrong answer before the
  change and the green run after it.
- **A Decisions table** for anything the landing did not settle. If there are
  no forks, say so.
- **Follow-ups,** listed rather than executed. That is the rest of the reference
  SDKs, where a field is projected once a consumer needs it, the JSON-LD exporter
  mapping for a new field, and `registries/implementations.json` where a new
  implementation appears.
