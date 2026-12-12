# Changelog

Changes to `@coffeejson/cli`. Changes to the format itself are in the
[root changelog](https://github.com/coffeejson-org/coffeejson/blob/main/CHANGELOG.md).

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
