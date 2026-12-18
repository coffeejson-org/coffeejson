# @coffeejson/cli

Validate a [CoffeeJSON](https://coffeejson.org) document, decode a share link,
and encode a document as a share payload or link, from the command line.

```sh
npx @coffeejson/cli validate recipe.json
npx @coffeejson/cli validate --strict recipe.json
npx @coffeejson/cli validate recipes/*.json
npx @coffeejson/cli decode "https://coffeejson.org/r?d=eyJjb2ZmZWVqc29uIjoi..."
npx @coffeejson/cli encode recipe.json --url --compress
```

`pnpm dlx` and `bunx` run it too. Installed, the command is `coffeejson`.

## Commands

| Command | What it does | Exit status |
|---|---|---|
| `validate <file>... [--strict]` | Checks each file against the [published schema](https://coffeejson.org/schema/1.0), or with `--strict` the [authoring schema](https://coffeejson.org/schema/authoring/1.0) and the [gear registry](https://coffeejson.org/registries/gear.json), which rejects `brand` or `model` beside a gear `id` it carries. For each file, prints one `<path>: <keyword>: <message>` line per issue and then `<file>: <n> issue(s)`, or `<file>: valid`. On stderr, `<file>: warning: <path>: <message>` for what the schema cannot state, such as `method: "espresso"` without `basis: "yield"` | 0 all valid, 1 if any file is not; a warning changes neither |
| `decode <url-or-payload>` | Prints the document a share URL or a bare payload carries, as JSON. Text with a scheme is read as a scanned link, by the [transport binding](https://coffeejson.org/docs/transport/)'s rules; text without one as a payload | 0 decoded, 1 refused |
| `encode <file> [--compress] [--url] [--host <host>]` | Prints the file as a share payload: base64url of the compact JSON, zlib-compressed with `--compress`. `--url` prints `https://<host>/r?d=<payload>`, host `coffeejson.org` by default | 0 encoded, 1 refused |

A file or payload that cannot be read as a document prints
`error: <kind>`, where `<kind>` is a name from the failure vocabulary every
reference implementation reports (`not_utf8`, `not_json`, `not_a_document`,
`too_large`, and the others in the
[integration guide](https://coffeejson.org/docs/integration-guide/)). Where
the reader gives a reason, it follows in parentheses, as in
`error: not_a_document (no "coffeejson" member)`. Given several files,
`validate` prints `<file>: error: <kind>`, with its reason, and goes on to the
next. Wrong arguments exit 2.

The schema check is a producer's lint, never an import gate: a document from
a newer minor version can fail it and still be valid to read
([Versioning](https://coffeejson.org/docs/spec/07-versioning/#the-published-schema)).

The commands and their output match the Python package's
`python -m coffeejson`, apart from each issue's message text, the parser's
words in a `not_json` reason, the gear registry lookup and several files in
one run, which only this command has.

## License

Apache-2.0.
