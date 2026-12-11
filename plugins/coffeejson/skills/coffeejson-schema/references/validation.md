# Validating the schema and the corpus

Two levels. The mechanical harness, then the convention lint the harness cannot
see.

## 1. The harness

From the repository root.

```sh
pnpm install
pnpm test
```

`pnpm test` builds the core package, which the transport scan vectors run
through, and then runs `node tools/validate-fixtures.mjs`. That command alone
tests whatever build is there.

It prints one line for each layer it checks, and the line says what that layer
proves. `pnpm test --verbose` prints every check. A failure prints where it
happens, and its label again at the end.

Report the final `N checks, M failure(s)` line verbatim.

Mind the branch. The harness validates whatever is checked out, so name the
branch in your report.

## 2. Validating a single document

```sh
pnpm validate:doc path/to/document.json
```

It runs only from inside the checkout.

**Schema-valid and conformant are not the same, in both directions.** Read
`fixtures/README.md`, section What "invalid" means here, and
`docs/spec/07-versioning.md`, section The published schema.

## 3. The convention lint, meaning what no validator can check

Walk the schema, and any diff under review, against this list. Findings are
recommendations, ranked by user impact. Route design smells to
`references/change-checklist.md`.

**Per property**

- It has a description a stranger could implement from. An attributed field
  says who claims it. A URL field says which URL it is.
- Naming holds, meaning `snake_case`, the `_s` duration suffix, no display
  units in names or values, no "Ref" on a rich object.
- Constraints are present where meaningful, meaning `minimum` or
  `exclusiveMinimum`, an anchored `pattern`, `minLength: 1` on ids, `format` on
  URIs and dates.
- Absence semantics are stated wherever a default exists, meaning the
  description says what a missing member means.
- If it is wording rather than data, the localization `$def` carries it.

**Per enum and vocabulary**

- The unknown-value handling is stated in the schema description **and** in
  `docs/spec/06-vocabularies.md`, in both its index row and its section, and
  the two agree.
- The handling matches the dividing line in the opening of
  `docs/spec/06-vocabularies.md`.
- Values are machine ids in `snake_case`, not labels. Registry slugs are
  `kebab-case`.
- The closed against open tier choice still holds. A closed enum that keeps
  growing odd values wants to be a registry.

**Schema-wide**

- No `additionalProperties: false` in the runtime schema, since forward
  compatibility depends on it.
- `$defs` are reused, meaning no near-duplicate inline shapes.
- `required` stays minimal, and nothing new is required on a recipe, a bean or
  a tasting.
- Every keyword is one draft-07 also has, apart from the renames `$defs`,
  `dependentSchemas` and `dependentRequired`.
- `$id` and the version pattern are unchanged within a major.
- `$comment` and description prose still match reality after the diff.

**Corpus parity**

- Every constraint has a fixture pair proving it, meaning a valid document that
  exercises it and an invalid one that pins the rejection wherever that is
  expressible, plus a row in `fixtures/README.md`.
- Spec prose exists for every schema feature and agrees with it. The prose is
  authoritative, so in a disagreement the schema is the bug. Flag it and propose
  the schema fix.
- Complete JSON blocks in the documentation still validate, which the harness
  checks, and still illustrate current best practice, which it does not.

**Corpus drift and data plausibility**

- Every corpus document and every documentation example expresses a concept
  through the field the **current** schema prefers, and not through a
  pre-landing workaround. An example of one is qualitative coarseness left in
  `grind.setting` once `grind.size` carries that scale.
- Claim values are domain-plausible, not merely type-valid. `roast_agtron` fits
  the range in `docs/spec/04-bean.md`, section Fields, and agrees with
  `roast_level`. Blend percentages sum sensibly. Dates are real.
- A landed field appears in at least one documentation example.

## 4. Reporting

Lead with the harness verdict, meaning the counts and the branch. Then the
convention findings in ranked order, each with a file or a pointer and a
one-line recommendation.

Bucket findings against the record so a settled item never reads as a fresh
proposal. **New.** **Already decided, adoption pending.** **Previously
considered and parked.** Report the second and the third rather than
re-proposing them, and if the pass concludes a settled answer is wrong for the
format, contest it inside its bucket with the argument, per
`references/change-checklist.md` section 0.

Close with anything that should become a Decisions row rather than a fix.
