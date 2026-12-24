# Quickstart

Write one CoffeeJSON document and check it, with nothing but Node.js 20 or
later. Three steps: install, write, validate.

## 1. Install

Nothing to install for the command line. `npx` fetches it on first use:

```
npx @coffeejson/cli --help
```

`pnpm dlx` and `bunx` run it too. Installed, the command is `coffeejson`. A
TypeScript or JavaScript program that reads or writes documents adds the core
package:

```
npm install @coffeejson/core
```

Or `pnpm add`, `bun add`.

## 2. Write

A document is one JSON object. `coffeejson` says which version of the format
it was written under, and `recipes` holds one or more recipes. Save this as
`recipe.json`:

```json
{
  "coffeejson": "1.4",
  "recipes": [
    {
      "title": "Weekday V60",
      "method": "pour_over",
      "brewer": { "id": "hario-v60" },
      "coffee": { "value": 15, "unit": "gram" },
      "water": { "value": 250, "unit": "gram" },
      "water_temp": { "value": 93, "unit": "celsius" },
      "grind": { "size": "medium_fine" },
      "steps": [
        { "kind": "bloom", "at_s": 0, "to_water": { "value": 30, "unit": "gram" } },
        { "kind": "pour", "at_s": 35, "to_water": { "value": 150, "unit": "gram" } },
        { "kind": "pour", "at_s": 80, "to_water": { "value": 250, "unit": "gram" } }
      ]
    }
  ]
}
```

Three things to notice:

- A weight, volume, temperature or pressure is an object with a `value` and a
  canonical `unit`, never a bare number. `ounce` is a weight: write fluid ounces
  of water as `milliliter`, about 29.6 to the fluid ounce.
- `at_s` is seconds from the start of the brew, and `to_water` is the total
  water poured so far, not the amount added at that step.
- `hario-v60` is an id from the
  [gear registry](https://coffeejson.org/registries/). Gear the registry lacks
  takes `"id": "custom"` and a `label`.

## 3. Validate

```
npx @coffeejson/cli validate --strict recipe.json
```

```
recipe.json: valid
```

`--strict` checks the authoring schema, which rejects a key it does not know,
and reports a `brand` or `model` written beside a gear id the registry has.
It does not report an id the registry lacks. A document with problems
prints one line per problem, each giving the path, the rule it broke and what
is wrong, then a count of issues on the last line, and exits with status 1.
Fix what it names and run it again.

Without `--strict`, the command checks the runtime schema, which a reader uses
and which ignores unknown keys. Lint what you write with `--strict`.

## Which number is which

- **The format.** A document's `coffeejson` is the format's `major.minor`.
  Write the current one; a reader accepts any minor of its major.
- **The schema.** Its address names the major line only, and the file there
  is republished at each release of the format.
- **The packages.** `@coffeejson/core`, `@coffeejson/react` and
  `@coffeejson/cli` each have their own version, and none of them is the
  format's.

[Versioning & conformance](spec/07-versioning.md) has the rules.

## Then what

- [**Overview**](spec/01-overview.md): what the format covers, and the three
  entities, recipe, bean and tasting.
- The [validator](https://coffeejson.org/validator/) checks a pasted document
  in the browser, and the [generator](https://coffeejson.org/generate/) builds
  one from a form.
- [**Integration guide**](integration-guide.md): the checklists for an app
  that reads or writes the format.
