# Changelog

Changes to `@coffeejson/cli`. Changes to the format itself are in the
[root changelog](https://github.com/coffeejson-org/coffeejson/blob/main/CHANGELOG.md).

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
