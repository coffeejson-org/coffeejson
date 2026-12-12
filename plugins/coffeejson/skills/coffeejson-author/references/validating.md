# Validating, and offering a document to the corpus

## The two schemas are not interchangeable

Lint what you write with the **authoring** schema. It closes every object,
rejects empty optional arrays, and requires `bean_ref` on every recipe once a
document carries more than one bean. The authoring check also looks each gear
`id` up in `registries/gear.json`, and rejects `brand` and `model` beside one
it carries. The runtime schema accepts each of those in silence: a typo'd
member name that every consumer would then ignore forever, an empty emission
where the member should have been absent, a recipe left unlinked when a second
coffee joined the document and co-location stopped associating anything, and
gear that contradicts its registry entry.

The runtime schema is still worth running, because a document has to pass it
to be a document.

## Running it

From a checkout of the `coffeejson` repository, after `pnpm install`.

```
pnpm validate:doc --authoring path/to/document.json
```

```
pnpm test
```

`pnpm validate:doc --authoring` checks one document against the authoring
schema. Without the flag, it checks the runtime schema. A document added to the
corpus has to leave `pnpm test` green.

Without a checkout, run the command line through `npx`. It checks the
authoring schema, reports a `brand` or `model` beside a registered gear id
(an id the registry lacks is not reported), and prints one line per issue. It
takes several files in one run and exits non-zero when any fails.

```
npx @coffeejson/cli validate --strict path/to/document.json
```

The site's validator at `/validator/` takes a pasted document, a URL or a
file and runs entirely in the browser.

## What a validator cannot catch

Every rule in `references/source-rules.md`. A fabricated temperature, a computed ratio, a
merged pair of sources and a translated description all validate perfectly. A
document that validates is well-formed, not faithful, and faithfulness is
checked by reading the source beside the document.

Run the self-check in `references/mistakes.md`, and one more check that the
schema cannot express.

- **Identifier uniqueness.** Every `id` unique within its own collection, and
  every `bean_ref` resolving to a bean in the same document.

## Offering a document to the public corpus

The route is a pull request, and `CONTRIBUTING.md` is the front door. Read
`recipes/README.md` first, then:

1. **The document**, at `recipes/<slug>.json`. The site generator refuses one
   without attribution. Every recipe in the document carries `author` and
   `based_on`, not merely the first. A document that carries a bag and no
   method is a complete transcription too, and there the bean owes a `roaster`
   name and a `url`.
2. **The catalog entry**, in `recipes/catalog.json`. Per-document display
   metadata for the site index: the `slug`, a `source_label` naming the
   publication in one line, and the date it was transcribed.
3. **The roaster's slug.** A bean from a roaster new to the corpus needs a line
   in `ROASTER_SLUG` in `apps/site/tools/gen.mjs`. Without one, the site build
   stops.
4. **A green harness**, from `pnpm test`.

**Keep the payload small.** A document is meant to ride inside a share URL and
a QR code, so the site's generator warns when the encoded URL passes 2500
characters. It does not refuse the document. The fix is to trim content, never
to truncate it. A cut-off roaster paragraph is a misquotation, and the honest
reduction is carrying less rather than carrying half a sentence.

## When the format could not carry something

Record what the source stated that no member could hold, and hand it to
whoever maintains the format. Report both a value that landed in a fallback and
a field you left out.
