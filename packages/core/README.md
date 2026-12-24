# @coffeejson/core

Framework-free TypeScript SDK for [CoffeeJSON](https://coffeejson.org) documents.

## A share link, end to end

```ts
import {
  decodeScanned, fmtClock, fmtMeasurement, formatRatio, normalize,
} from "@coffeejson/core";

const result = decodeScanned(scannedText);
if (!result.ok) throw new Error(result.error.kind); // one of DECODE_ERROR_KINDS

const recipe = normalize(result.document).recipes[0]!;

console.log(recipe.title);                                  // Everyday V60
console.log(
  `${recipe.method} · ${fmtMeasurement(recipe.coffee)} → ` +
  `${fmtMeasurement(recipe.water)} · ${formatRatio(recipe.ratio, recipe.ratioDerived)}`,
);                                            // pour_over · 15 g → 250 g · 1 : 16.7
for (const s of recipe.steps)
  console.log(`${fmtClock(s.atS!)} ${s.text} → ${fmtMeasurement(s.toWater)}`);
                                              // 0:00 Bloom → 50 g …
```

## Change a recipe and share it

```ts
import { decodeScanned, encodePayload, type CoffeeJSONDocument } from "@coffeejson/core";

const result = decodeScanned(scannedText);
if (!result.ok) throw new Error(result.error.kind);

const doc = structuredClone(result.document) as CoffeeJSONDocument;
const recipe = doc.recipes![0]!;
recipe.coffee = { value: 18, unit: "gram" };
if (recipe.water) delete recipe.ratio; // it described the old dose

const link = `https://yourapp.example/r?d=${encodePayload(doc)}`;
```

Edit the decoded document, not the result of `normalize`. That is a view for
drawing, and `encodePayload` refuses it.

A link carries at most 8192 bytes of JSON (`MAX_PAYLOAD_BYTES`), and every
reader refuses more. `encodePayload` does not check the size, so a document with
long `notes` or many recipes gives a link that nobody can open. Read the payload
back first, and offer the file when it does not decode:

```ts
const d = encodePayload(doc);
const shareable = decodePayload(d).ok; // false past 8192 bytes: offer a .json file
```

## Install

```sh
npm install @coffeejson/core
```

Or `pnpm add`, `bun add`.

This package's version is its own, not the document's `coffeejson` version
([Versioning](https://coffeejson.org/docs/spec/07-versioning.md#what-you-can-rely-on-today)).

From a checkout of this repository, `pnpm install && pnpm -r build` produces
`dist/`. Depend on the package by path from there.

- **Types** — wire interfaces for the format (`CoffeeJSONDocument`, `Recipe`, `Bean`, …).
- **Codec** — `decodeScanned(text)` takes a scanned string in and returns a
  document or a stated reason. It parses the URL, requires `http(s)`, reads
  `?d=` and decodes. The
  [scan vectors](https://github.com/coffeejson-org/coffeejson/blob/main/fixtures/transport/scan-vectors.json)
  pin its behavior, and you can run your own intake against them.

  `decodePayload` / `encodePayload` are the layer beneath (base64url ⇄ UTF-8
  JSON; the decoder holds the size cap and the version gate), and
  `payloadFromLocation(search)` reads the `?d=` query. A document decoded and shared again keeps every member and
  value, and not the author's bytes: `encodePayload` writes a number as the
  shortest decimal that reads back to the same value, so `93.2` stays `93.2`,
  and `93.20` becomes `93.2`. An integer past 2^53 is rounded, as `JSON.parse`
  rounds it.
  For a document with no transport, such as a POST body or a paste,
  `checkEnvelope(value)` applies the same envelope rules to the parsed JSON and
  returns the same result and `DecodeError` reasons as a link.
  `decodeDocumentText(text)` is that path for file text. It discards a leading
  byte-order mark, which the File binding says a consumer tolerates rather than
  rejects, then calls `checkEnvelope`. Use it instead of `JSON.parse` on a
  file, which throws on a mark some editors write.

  Success is a `DecodedDocument`: an envelope that passed the version gate and
  holds an object in `beans` or in `recipes`. Nothing inside a collection has
  been read —
  its elements are `unknown`, and `normalize` is the typed read. `CoffeeJSONDocument` is the
  producer shape, what `encodePayload` takes.

  `DECODE_ERROR_KINDS` lists those reasons, and `defaultLabels.decodeErrors`
  words each one, so a UI has a message for every reason. The error's `detail`,
  where it has one, says what was found, in English: for file text that is not
  JSON the parser's own message, for `unsupported_version` the version stated.
  Show it beside the sentence.
  `FORMAT_VERSION` is the version a document you emit states,
  `SUPPORTED_MAJOR` the major this build reads, and `MEDIA_TYPE` the type a
  document travels under.

- **`normalize(unknown, { locale? }) → NormalizedDoc`** — a total function: any JSON value in,
  well-typed view-model out. It drops what it cannot read, reads a document
  that breaks a producer rule as the format's
  [repairs](https://coffeejson.org/docs/spec/07-versioning.md#repairs) say, and
  resolves associated-bean pairing and ratio derivation, so an untrusted
  payload cannot crash a renderer built on it. It projects all three
  collections, including
  `tastings`. It projects **a chosen subset of each entity**, what a card
  renders. It leaves these on the wire, for a consumer to read from the
  document itself: a recipe's `images`; a bean's `certifications`, `decaf`,
  `form`, `images`, `lang`, `preferred_extraction`,
  `production_roaster` and `rest_days`; an origin's `type`; a step's
  `action_duration_s`. A `ratio` taken from a window's midpoint sets
  `ratioDerived`, and `formatRatio(ratio, ratioDerived)` marks it `≈`. A step's `text` is
  its `label`, or its `instruction` when the step has no label or a blank one, so a consumer that
  needs both reads them off the document. Pass the reader's languages as `locale`,
  one BCP-47 tag or a list such as `navigator.languages`, and the human text comes
  from the `localizations` entry that matches, by BCP-47 lookup, and from the
  document's own text where none does. `en-US` takes an `en` entry, and a reader
  who lists the document's own language first keeps the original. The view holds
  one language, so share the document and never the view.
- **Formatters** — measurement, m:ss clock, finish time or window, ratio,
  additions, gear labels, and
  `vocabularyLabel` for any closed set; `summary()`
  one-liners for link previews.
- **Schema** — the published JSON Schema ships with the package:
  `@coffeejson/core/schema` is the runtime schema and
  `@coffeejson/core/schema/authoring` the strict authoring variant. The
  package includes no validator. Bring a draft-2020-12 one.
- **Gear registry** — `@coffeejson/core/registries/gear.json` is the gear
  registry as of this release, with its dated `version`. No schema lists gear
  ids, so `gearRegistryIssues(document, registry)` is the lint that looks them
  up: it reports `brand` or `model` beside a gear `id` the registry carries,
  and leaves an `id` it lacks alone. Pass it a newer copy of the file to check
  against that one.
- **`documentWarnings(document)`** — what the format has a validator warn of and
  no schema can state, each with its JSON Pointer.
- **`safeUrl`** — scheme allowlist (`https:`, `http:`, `mailto:`) for anything
  that becomes an `href`.
- **Vocabularies** — the format's closed sets, [below](#vocabularies).

Zero runtime dependencies. ESM only. Runs anywhere ES2020 + `TextDecoder`/`atob`
exist: browsers, edge workers, Node ≥ 18.

## Vocabularies

**Every** closed set the format defines is vended here, each as a readonly
array of tokens with a union derived from it: `BREW_METHODS` / `BrewMethod`, `STEP_KINDS` / `StepKind` (plus
`DEFAULT_STEP_KIND`, the kind a document means when it states none), `PROCESSES`,
`ROAST_LEVELS`, `BEAN_FORMS`, `FILTER_MATERIALS`, `GRIND_SIZES`, `QUANTITY_BASES`
(plus `DEFAULT_QUANTITY_BASIS`), `ORIGIN_TYPES`, `PARTY_TYPES` and
`PREFERRED_EXTRACTIONS`. The unit enums are five, not one: `MASS_UNITS`, `WATER_UNITS` (the only one
that accepts a volume), `TEMPERATURE_UNITS`, `PRESSURE_UNITS`, `ALTITUDE_UNITS`,
with `Unit` and `UNITS` derived as their union. Two open registries vend their
*recommended* values under names that say so: `RECOMMENDED_ADDITION_TYPES` and
`RECOMMENDED_PRODUCER_ROLES`.

The arrays hold tokens, not display strings. Labels live in `defaultLabels`.
`vocabularyLabel(table, token)` reads a label. It gives the `other` label, or an
empty string when the set has none.

**A union names what this build knows — never what a document may say.** A
consumer must accept an unknown enum value rather than reject the document, so no
growable wire field is typed by one of these. Match against them; do not gate on
them. Each set's fallback is in the
[Vocabularies index](https://coffeejson.org/docs/spec/06-vocabularies.md#index).

Each array equals the [schema](https://coffeejson.org/schema/1.0)'s `enum`, in
its order.

## The `<coffee-json>` element

A page that is not a React app can show a document with one tag. The element
is framework-free, renders the same facts as the
[`@coffeejson/react`](https://www.npmjs.com/package/@coffeejson/react) cards,
and ships in this package.

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/@coffeejson/core@VERSION/dist/element/auto.js"></script>

<coffee-json src="/coffees/nano-challa.json">
  <a href="/coffees/nano-challa.json">Nano Challa, as CoffeeJSON</a>
</coffee-json>
```

Replace `VERSION` with the release you tested, and keep it pinned, because the
script runs on your page. With a bundler, import it instead:

```ts
import "@coffeejson/core/element/auto"; // registers <coffee-json>
// or register it yourself, under any name:
import { defineCoffeeJson } from "@coffeejson/core/element";
defineCoffeeJson("brew-card");
```

Both entries need a browser, because they extend `HTMLElement` when they load. In a
framework that also renders on a server, import them from code that runs
only in the browser.

**The children are the fallback.** They show until a document renders, and
they stay if the script never loads or the document does not decode, so a page
with JavaScript off keeps a working link.

| Attribute | What it does |
| --- | --- |
| `src` | A URL that serves the document. Fetched, then checked like any decoded document. |
| `d` | A payload, the same string a share link carries after `?d=`. Wins over `src`. Padding is accepted, so a template filter that emits padded URL-safe Base64 produces a valid value. |
| `units` | `metric`, `imperial` or `as-authored` (the default). |
| `lang` | A BCP-47 tag. Formats the digits, for example `de` for a decimal comma, and shows the publisher's own translation where the document carries one in that language. Without it the document shows in its own language. |
| `viewer` | A viewer's URL, absolute or a path on your site, `http` or `https` only. Adds an "Open" link to it with the payload as `?d=`. Without it there is no such link, because the package picks no host for you. A document from `src` that is past the 8192 bytes a link carries gets no link either. |
| `viewer-label` | The text of that link, in your page's words and language. The default is "Open". The value is shown as text, never as markup. Without `viewer` it does nothing. |
| `labels` | Captions in your page's words, as JSON: a `PartialLabels` object, merged over the English defaults the way the React cards' `config.labels` is, so you name only what changes. `actions.download` is the Download button. A value that is not a JSON object keeps the defaults; the element still renders and reports nothing, because the document is fine. Every label is shown as text, never as markup. |
| `jsonld` | When present, the element adds the document's schema.org JSON-LD to the page's `<head>`, and removes it when the element goes. When absent, it adds nothing, because your page may already describe the same product. |

A page with script sets the same overrides as an object on the `labels`
property, with no JSON to escape. The property, while it is not `null`, wins
over the attribute. `viewer-label` is the Open link's text either way.

```js
document.querySelector("coffee-json").labels = {
  facts: { coffee: "Kaffee", waterTemp: "Temperatur" },
  actions: { download: "Herunterladen" },
};
```

When a document cannot be shown, the element sets `data-error` to the
failure's name and fires `coffeejson-error` with it as `detail.kind`. The
names are the ones `DECODE_ERROR_KINDS` lists, plus `fetch_failed`
for a `src` that could not be fetched. A document that decodes and holds no
bean or recipe the element can draw fails as `empty_document`.
`coffeejson-load` fires when a document renders, and `element.document` holds
it. Both events bubble and cross shadow boundaries.

**Styling.** The element draws the card in a shadow root, so your page's CSS does not
apply inside it. Theme it with the custom properties `--cj-accent`,
`--cj-fg`, `--cj-muted`, `--cj-bg`, `--cj-border`, `--cj-radius`, `--cj-space`
and `--cj-font`, set on the element. Style a single part with `::part()`. Every
class name the React cards use is a part, for example
`coffee-json::part(cj-title)` or `coffee-json::part(cj-bean-card)`. A link
inside a card is `cj-link`, the Download button is `cj-download`, and the
viewer link is `cj-open`.

**A document is untrusted input.** Every value reaches the page as text, never
as markup, and a URL becomes a link only when it is `http`, `https` or
`mailto`.

## schema.org JSON-LD export

A page that renders a recipe can expose it to search engines and agents as
[schema.org `Recipe`](https://schema.org/Recipe) structured data, and a bean as
[`Product`](https://schema.org/Product) ([below](#a-bean-as-product)).
`@coffeejson/core` ships both exporters:

```ts
import { recipeJsonLd } from "@coffeejson/core";

const ld = recipeJsonLd(doc, 0, { url: "https://example.com/recipes/sunday-v60" });
// null when the input is unexportable (no recipe at that index, or no usable title)
```

`documentJsonLd(doc, { url })` applies both to a whole document, by the rule
a page wants: every recipe as a `Recipe` node, or, when the document has no
recipe, every bean as a `Product` node.

The caller serializes and embeds the result:

```html
<script type="application/ld+json">{ …the returned object… }</script>
```

When serializing into an inline `<script>`, escape `<` (for example
`JSON.stringify(ld).replace(/</g, "\\u003c")`) so no string member can close
the tag.

### The mapping

`@context: "https://schema.org"` · `@type: "Recipe"`.

| CoffeeJSON | JSON-LD | Rule |
| --- | --- | --- |
| `title` | `name` | verbatim (a recipe without a usable title exports `null`) |
| `description` | `description` | verbatim |
| `images` | `image` | the array, verbatim |
| `author` | `author` | `Person`/`Organization` by the party's `type`; absent `type` reads as `Person` (the author role's default); a party without a usable `name` is omitted |
| `based_on` | `isBasedOn` | the URL, verbatim |
| `date_published` | `datePublished` | verbatim (both ISO 8601 calendar dates) |
| `lang` | `inLanguage` | verbatim (both BCP-47), or the tag of the localization `locale` picked |
| `finish_s` | `performTime` | ISO 8601 duration — `150` → `"PT150S"`. A `finish_window_s` alone exports nothing, because `performTime` holds one duration and a midpoint is not the author's |
| `yield` | `recipeYield` | the rendered mass, for example `"47 g"` — never a fabricated cup count |
| `coffee` + the associated bean | `recipeIngredient[0]` | `"15 g coffee — Nano Challa (Example Roastery)"`; the bean resolves by the [association rules](https://coffeejson.org/docs/spec/02-envelope.md#association-explicit-reference); unlinked → `"15 g coffee"` |
| `water` | `recipeIngredient[]` | `"250 g water"` |
| `additions[]` | `recipeIngredient[]` | one per addition, the registry value verbatim — `"120 g ice"`, `"100 g milk (oat)"` (`note` in parentheses) |
| `steps[]` | `recipeInstructions[]` | one `HowToStep` per step with something human to say: `text` = `instruction`, else the pour-target derivation (`"Pour to 250 g"`); a step with neither is skipped. An author-customized `label` is exported as the step `name` |
| `brewer` / `basket` / `grind.grinder` | `tool[]` | `HowToTool`, named by `label`, else brand + model, else the id |

The optional `url` option is the page's canonical URL. It lands on the JSON-LD
`url` member. The optional `locale` is the one `normalize` takes: pass the same
value to both, so the structured data says what the page shows.

### A bean as `Product`

```ts
import { beanJsonLd } from "@coffeejson/core";

const ld = beanJsonLd(doc, 0, { url: "https://example-roastery.com/products/nano-challa" });
// null when the input is unexportable (no bean at that index, or no usable name)
```

The node carries **no `offers`**. Price, stock and lot size are the listing's
facts, not the coffee's ([Overview § Design principles](https://coffeejson.org/docs/spec/01-overview.md#design-principles),
principle 4). The identity is exported as `additionalProperty` under the
CoffeeJSON member names, with the wire values verbatim.

| CoffeeJSON | JSON-LD | Rule |
| --- | --- | --- |
| `name` | `name` | verbatim (a bean without a usable name exports `null`) |
| `url` | `sameAs` | the roaster's listing, verbatim — omitted when it equals the page `url` |
| `description` | `description` | verbatim |
| `images` | `image` | the array, verbatim |
| `roaster` | `brand` | `Organization`/`Person` by the party's `type`; absent `type` reads as `Organization` (the roaster role's default); a party without a usable `name` is omitted |
| `origin.items[].country` | `countryOfOrigin` | one `Country` node per distinct code, in stated order; a single-country origin exports one node, not an array. The code is exported as `identifier`, never as `name` |
| `roast_date` | `productionDate` | verbatim (both ISO 8601 calendar dates) |
| a **single lot**'s `region` · `producers[]` · `altitude` · `harvest_time` | `additionalProperty[]` | one `PropertyValue` each (`producer` per named party; `altitude` as `value` or `minValue`/`maxValue` with UN/CEFACT `unitCode` `MTR`/`FOT`). Exported only when the origin has exactly one item and is no stated blend, so a blend exports its countries and nothing finer |
| `process` · `drying_method` · `varietals` · `roast_level` · `roast_agtron` · `rest_days` · `production_roaster` · `decaf` · `form` · `preferred_extraction` · `certifications` · `roaster_notes` | `additionalProperty[]` | one `PropertyValue` each, `name` = the member name, `value` = the wire value verbatim (arrays stay arrays; `rest_days` as `minValue`/`maxValue` with `unitText: "day"`) |
| `origin.items[].process` · `origin.items[].varietals` | `additionalProperty[]` | only where the bean states none of its own. **One lot** is the bag, so both fall back to it. **Several lots**: `process` exports the distinct union across them, and `varietals` does not |

Never exported: `id`, `lang`, the `localizations` that `locale` did not pick, `origin.type`, each producer's
`role`, and the remaining `origin.items[]` members `name` and `percentage`.

### What is never exported

The exporter is **document-true**: absent data stays absent, and nothing is
fabricated for the sake of search features.

- No `offers`, `price`, `aggregateRating`, `review`, `nutrition`, servings or
  `keywords`. CoffeeJSON carries none of these.
- **No `prepTime`/`cookTime`/`totalTime`.** `finish_s` is the length of the
  pour schedule, which is what schema.org means by `performTime`, a time that
  excludes preparing the supplies. Google's Recipe rich result reads
  `prepTime`/`cookTime`/`totalTime` and does not document `performTime`, so a
  page relying on this export alone shows no time in search results. A publisher
  who stands behind an end-to-end figure for its own pages can add `totalTime`
  at the page layer.
- **No `image` the document does not carry.** A recipe without `images`
  exports no `image` member, even though image-less recipes are not eligible
  for search rich results.
- `generator`, `bean_ref`, `recommended`, `notes`, and the
  numbers with no schema.org slot (`ratio`, `water_temp`, `grind` values,
  `pressure`, `preinfusion_s`). Authors who want those in the instructions
  put them in step `instruction` text, which exports verbatim.

### Rendering language

The exporter renders only ingredient strings and derived step labels, in
English. Everything else passes through verbatim, so a document's own language
(titles, instructions, `description`) is kept and declared via `inLanguage`.

## License

The code in `dist/` is Apache-2.0 ([`LICENSE`](LICENSE)). The data the package
ships is CC0-1.0 ([`LICENSE-CC0`](LICENSE-CC0)): the gear registry
in `registries/gear.json` and the two JSON Schemas in `schema/`. Copy, change
and ship them with no attribution. The gear registry names products by their
makers' brand and model names; CC0 covers the data, not those marks.
