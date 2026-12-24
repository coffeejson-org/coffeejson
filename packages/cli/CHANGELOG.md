# Changelog

Changes to `@coffeejson/cli`. Changes to the format itself are in the
[root changelog](https://github.com/coffeejson-org/coffeejson/blob/main/CHANGELOG.md).

## [0.4.1] — 2026-12-25

### Changed

- Requires `@coffeejson/core` `^1.6.1`.
- `validate`'s warning for `method: "espresso"` without `basis: "yield"` ends
  with what to do: set the basis, give the yield, and remove `water` and
  `ratio`. Adding the `ratio` that the schema's lines ask for made a valid
  recipe that reads its yield as brew water.

## [0.4.0] — 2026-12-24

### Added

- `validate` warns, on stderr, of what the format has a validator warn of and no
  schema can state, as `<file>: warning: <path>: <message>`:
  `method: "espresso"` without `basis: "yield"`, a step's `to_water` below an
  earlier one, a `finish_s` outside its `finish_window_s`, a window whose `min`
  is above its `max`, an `id` that two elements of a collection share, a
  `bean_ref` or `recipe_ref` that matches no `id`, and a localization whose
  `steps` are not as many as the recipe's. Targets in grams and in milliliters
  compare on one scale, at 1 g to the milliliter. A warning changes neither the
  result line nor the exit status. It is printed on one line, with a control
  character escaped as `\uXXXX`, because it can quote a locale tag or an `id`.

### Changed

- Requires `@coffeejson/core` `^1.6.0`, for format 1.4.
- `validate` reports `error: empty_document` for a document whose `beans` and
  `recipes` hold no object, such as one whose `recipes` is `[17]`, as
  `@coffeejson/core` now reads one. It listed the element as an issue of the
  schema.
- `validate` says what is wrong with a file that is no document, after the
  kind: `error: not_json` with the parser's message,
  `error: not_a_document (no "coffeejson" member)` and
  `error: empty_document` with its reason. For a version outside MAJOR.MINOR,
  such as one with a patch number, it says how to write it beside the version it
  found. A reason is printed on one line, with a control character escaped. The
  first three printed the kind alone.
- `validate` escapes, in a key name or path segment that it prints as a JSON
  string, the control characters such a string keeps: DEL, a C1 control and
  the two line separators, each as `\uXXXX`. A key that holds one reached the
  terminal as it was.
- The schemas define `finish_window_s`, which `--strict` refused as an unknown
  member, and refuse `custom` gear whose `label` is empty or whitespace alone.

## [0.3.0] — 2026-12-12

### Added

- `validate` takes several files, as in `coffeejson validate recipes/*.json`.
  It checks every one, prints a line that names each file and its result, and
  exits 1 when any fails. A file it cannot read is `<file>: error: <kind>`, and
  the rest are still checked. One file prints what it did before.

### Changed

- Requires `@coffeejson/core` `^1.5.0`.
- `validate` names the unknown keys at the end of an `additionalProperties`
  line, all of one object's on its one line, and lists a closed set's allowed
  values at the end of an `enum` line when there are twelve or fewer. The lines
  and the issue count are as before.
- `validate` prints a key name or path segment that is not a plain name
  (letters, digits, `_`, `.`, `-`) as a JSON string, so a key holding a newline
  or an escape sequence cannot forge a line or reach the terminal.

## [0.2.0] — 2026-12-04

### Added

- `validate --strict` looks each gear `id` up in the gear registry that
  `@coffeejson/core` ships, and reports `brand` or `model` beside one it
  carries as `<path>: registry: <message>`. Requires `@coffeejson/core`
  `^1.4.0`, for format 1.3, whose authoring schema no longer makes that
  check.

## [0.1.0] — 2026-12-03

### Added

- `validate`, `decode` and `encode`, with the Python package's commands,
  options and exit statuses. Requires `@coffeejson/core` `^1.3.0`, for format
  1.2.
