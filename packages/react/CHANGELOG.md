# Changelog

Changes to `@coffeejson/react`. Changes to the format itself are in the
[root changelog](https://github.com/coffeejson-org/coffeejson/blob/main/CHANGELOG.md).

## [1.6.1] — 2026-12-25

### Changed

- Requires `@coffeejson/core` `^1.6.1`.

### Fixed

- `StepList` and `StepCard` show the kind of a step that states no text and no
  target, such as "Stir", from `labels.stepKinds`. They showed its time alone.
- `StepCard` with `variant="compact"` shows the text or the kind of a step that
  pours nothing. It was blank.
- `import "@coffeejson/react/styles.css"` type-checks without a bundler's types.
  TypeScript 7 refused it with TS2882.
- The README says that `CoffeeJSONView` takes the document and not what
  `normalize` returns, and that a card or a timer used on its own needs a
  `cj-view` wrapper for the default skin. Its examples do both.

## [1.6.0] — 2026-12-24

### Added

- `CoffeeJSONView` shows the publisher's own translation in the language
  `config.locale` names, where the document carries one. Without a `locale` the
  document shows in its own language, as before.
- `RecipeCard`, `StepList` and `Countdown` with `target: "finish"` show a brew
  time that the source prints as a window, such as "0:25–0:30".
- `useBrewAlong(recipe)` takes the recipe and runs to the end of the brew, which
  for one printed as a window is the window's last second. The call with
  `recipe.steps` and `recipe.finishS` still works, for a clock that ends at a
  second of your choosing.

### Changed

- Requires `@coffeejson/core` `^1.6.0`, for format 1.4.
- `RecipeCard` shows a ratio for brew water stated in milliliters, at 1 g to
  the milliliter as the format now defines: 15 g of coffee and 225 mL of water
  show "1 : 15". `StepList` shows a pour's increment from a target in grams to
  one in milliliters. The water still shows in milliliters, in every unit
  system.
- `RecipeCard` shows `labels.recipeFallback`, "Untitled recipe" by default, for
  a recipe with no title, or one whose title is empty or whitespace alone. It
  drew an empty heading.
- A step whose `label` is empty or whitespace alone shows its `instruction`, as
  the format now reads blank text. It showed the blank.

### Fixed

- `RecipeCard` shows an addition's type, temperature and note beside its
  amount. Anything but ice showed as "Other" and its amount.
- `RecipeCard` marks a ratio taken from a window's midpoint `≈`, so it does not
  look like the author's number.
- The first control of `BrewControls` starts the clock when the brew stands
  idle at zero: after "Start over", or with `autoStart` off. It read "Resume"
  and did nothing, in every release, because `resume()` acted only on a paused
  clock. `resume()` now starts an idle clock from zero, and still leaves a
  finished brew finished.

## [1.5.0] — 2026-12-12

### Changed

- Requires `@coffeejson/core` `^1.5.0`. The components did not change.

## [1.4.0] — 2026-12-04

### Changed

- Requires `@coffeejson/core` `^1.4.0`, for format 1.3. The components did not
  change.

## [1.3.0] — 2026-12-01

### Changed

- Requires `@coffeejson/core` `^1.3.0`, for format 1.2. The components did not
  change.

## [1.2.0] — 2026-10-13

### Changed

- The package depends on `@coffeejson/core` `^1.2.0`, the release that adds
  the `<coffee-json>` element. The components have no behavior change of
  their own.

## [1.1.0] — 2026-09-11

### Changed

- The package depends on `@coffeejson/core` `^1.1.0`. Cards show gear as
  core's `gearLabel` renders it: the registry label for a known id, with
  `variant` beside it.
- The components have no behavior change of their own.
