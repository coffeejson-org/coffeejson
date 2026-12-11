# The registries

Curated lists that a CoffeeJSON document points into, published as data. Two of
them are useful on their own, apart from the format: the **gear registry** of
coffee brewers, grinders, baskets, scales and kettles, and the **varietal
registry** of coffee variety names with their aliases.

| File | What it lists | Served at |
|---|---|---|
| [`gear.json`](gear.json) | Brewing equipment: a stable kebab-case `id`, a neutral `label`, its `roles`, a `category` for a brewer, `brand` and `model` where unambiguous, and the file's dated `version` | <https://coffeejson.org/registries/gear.json> |
| [`varietals.json`](varietals.json) | Coffee variety names: the canonical `name`, its `kind`, its `species`, and the `aliases` and breeding codes it absorbs | <https://coffeejson.org/registries/varietals.json> |
| [`addition-types.json`](addition-types.json) | Recommended values for `recipe.additions[].type` | <https://coffeejson.org/registries/addition-types.json> |
| [`producer-roles.json`](producer-roles.json) | Recommended values for `producers[].role` | <https://coffeejson.org/registries/producer-roles.json> |
| [`implementations.json`](implementations.json) | Software that reads or writes CoffeeJSON, each entry self-declared | <https://coffeejson.org/registries/implementations.json> |

Each file is one JSON object: a `$comment` that states its rules, and one array
of entries. `gear.json` also states its `version`, the date of its last change.
The served copy is this directory as of the site's last deploy.

## Using the gear and varietal data

- **Fields.** [Vocabularies § Gear registry](../docs/spec/06-vocabularies.md#gear-registry)
  and [§ Varietal registry](../docs/spec/06-vocabularies.md#varietal-registry)
  define every member. Neither list is exhaustive: a document can name gear
  the registry lacks with `id: "custom"` and a `label`, and a consumer passes
  an unknown variety name through verbatim.
- **Stability.** A published gear `id` or variety `name` is not renamed. A
  misspelled id gets an alias, and a published alias that names more than one
  product is removed
  ([Versioning § Registry governance](../docs/spec/07-versioning.md#registry-governance)).
- **Names.** A gear `id` never changes and a `label` may. An entry whose
  label changed lists the earlier ones in `former_labels`, newest first.
  `names` maps a BCP-47 language tag to `{ "name", "source" }`: the name the
  maker itself publishes in that language, and the page that prints it. It is
  never a translation. Show `names[locale].name` where there is one, else
  `label`.
- **Versions.** Adding an entry bumps no version of the format, and no schema
  lists gear ids. To take a newer gear registry, replace the file, and read its
  `version` to tell which one you hold. What each version added, and each id
  renamed with its old id kept as an alias, is in
  [`CHANGELOG.md`](CHANGELOG.md). Pin a commit of this repository to hold a
  fixed copy.

## License

[CC0 1.0 Universal](../LICENSE), like the rest of the format's artifacts: no
attribution is required. The gear registry names products by their makers'
brand and model names; CC0 covers the data, not those marks.

## Adding an entry

A pull request against the file. [Contributing § Registry entries](../CONTRIBUTING.md#registry-entries)
gives the house rules, and what a gear change regenerates.
