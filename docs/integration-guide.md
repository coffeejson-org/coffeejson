# Integrating CoffeeJSON

How to make an application read CoffeeJSON documents, write them, and
interoperate with other implementations. This guide is
**non-normative**. Every rule here links to its normative home in the
[specification](README.md).

The [Overview](spec/01-overview.md#conformance-language) defines the
**consumer** and the **producer**. What conformance requires of each is
specified in [Versioning § Conformance](spec/07-versioning.md#conformance).
This guide covers the same rules in build order.

## Consuming — the import checklist

**1 · Accept the intake channels you have.** A [document](spec/02-envelope.md)
arrives in one of four forms: a file with media type
[`application/vnd.coffeejson+json`](spec/07-versioning.md#media-type) and the
[extension](spec/07-versioning.md#file-extension) `.json` or `.coffeejson`,
both of which you accept, a [share URL](transport.md#share-url)
(`https://<host>/r?d=<base64url payload>`), a QR code encoding that same URL,
or an [HTTP response](transport.md#http) whose body is the document. Start with
the URL form, which is how documents circulate.

**2 · Extract from any host.** Your scanner or link handler SHOULD attempt `d=`
extraction on **any** `http(s)` URL, including hosts you have never seen
([Transport § Accepting links from any
host](transport.md#accepting-links-from-any-host)).

**3 · Decode exactly, and reject exactly.** The decode algorithm is short and
fully specified in [Transport § Encoding](transport.md#encoding); implement it
from there, where it is normative. The repository ships
[scan-input test vectors](../fixtures/transport/scan-vectors.json) with
expected outcomes. Run your intake against them. An importer that reads only
files still runs the version vectors among them, decoding each payload to the
document it carries: `newer-minor`, `later-minor`, `unsupported-major`,
`newer-major`, `bare-major`, `leading-zero-major` and `patch-component`. The
envelope's version gate is the same for a file as for a link.

**Name your failures these twelve things.** Each rejecting vector states the one
it expects, as a `kind` member. Those names are the format's error vocabulary,
and every reference SDK reports exactly these:

| Outcome | What it means | TypeScript, Python | Swift |
|---|---|---|---|
| no payload | no `d` parameter, or an empty one | `no_payload` | `.noPayload` |
| malformed base64 | characters outside both Base64 alphabets, other than ASCII whitespace | `malformed_base64` | `.malformedBase64` |
| unrecognized encoding | first byte is neither `{` nor a zlib header | `unrecognized_encoding` | `.unrecognizedEncoding` |
| damaged compression | a zlib stream that did not survive the wire | `damaged_compression` | `.damagedCompression` |
| too large | past the 8192-byte cap, as sent or after inflating | `too_large` | `.tooLarge` |
| not UTF-8 | the bytes are not text | `not_utf8` | `.notUTF8` |
| not JSON | text, but not JSON | `not_json` | `.notJSON` |
| not a document | JSON, but no usable `coffeejson` member | `not_a_document` | `.notADocument` |
| unsupported version | a major your build does not support, or a marker outside MAJOR.MINOR (`"1"`, `"1.0.0"`, `"01.0"`) | `unsupported_version` | `.unsupportedVersion` |
| empty document | neither `beans` nor `recipes` carries anything | `empty_document` | `.emptyDocument` |
| not a URL | a scan that is not a URL at all — scanned input only | `not_a_url` | `.notAURL` |
| not http(s) | a URL of another scheme, `javascript:` or `data:` — scanned input only | `not_http` | `.notHTTP` |

**These are decode failures only.** A document that decoded and then failed
*your* rules belongs to a separate vocabulary of your own. **Do not collapse
them.** "Not UTF-8", "not JSON" and "not a document" are three defects with
three different fixes. Report `empty_document` only when both `beans` and
`recipes` are empty. A valid document that carries only what your app does
not read, such as beans alone for an importer of recipes, is not empty: tell
the user so in a message of your own, outside this vocabulary.

**4 · Gate on the major version only.** Decide support by the **major**
component of `coffeejson`. If the major is the same and the minor is newer,
accept the document. You can reject a newer major, with a clear "unsupported
version" message ([Versioning § The version
gate](spec/07-versioning.md#the-version-gate)).

**5 · Never gate imports on schema validation.** The published [JSON
Schema](https://coffeejson.org/schema/1.0) is a *producer* gate. The [fallback
rules](spec/06-vocabularies.md) govern import ([Versioning § The published
schema](spec/07-versioning.md#the-published-schema)).

**6 · Ignore the unknown, and fall back per vocabulary.** The
[forward-compatibility
contract](spec/01-overview.md#the-forward-compatibility-contract-summary) is
the rule every other step depends on. Ignore unknown members at any depth, and
never reject a document over them. Unknown *values* of known fields follow each
vocabulary's stated fallback, and the [index table in
Vocabularies](spec/06-vocabularies.md#index) lists every one.

**7 · Convert units, or treat the measurement as absent.** Convert each unit
you recognize into your own canonical store, and never guess an unrecognized
one ([Vocabularies § Units](spec/06-vocabularies.md#units)). If your timer runs
on a scale, convert `milliliter` water by your own model and show each value as
converted ([Recipe § Water quantity](spec/03-recipe.md#water-quantity)).

**8 · Preserve step order, and show what you do not model.** A recipe's
`steps` array order is authoritative. Preserve a step kind you do not model
(a pour-over app that meets `tamp`) and show it read-only. See
[Recipe § Mixed-capability consumers](spec/03-recipe.md#mixed-capability-consumers).

**9 · Resolve bean↔recipe association by the one rule.** An explicit `bean_ref`
wins, even when it matches no bean. Without one, the recipe is for the
single co-located bean, if there is one
([Envelope § Association](spec/02-envelope.md#association-explicit-reference)).

**10 · Preserve on re-share.** When you re-emit an unedited document you did
not author, carry the members you did not recognize. A document you rebuild can
drop them, and you say so ([Overview § Preservation on
re-share](spec/01-overview.md#preservation-on-re-share)).

**11 · Treat grind `size` as the word apps share.** Let each user record, in
your app, which setting on their own grinder gives each of the seven [`size`
levels](spec/06-vocabularies.md#grind-size). When a recipe arrives with a
`size`, show the sender's grind as stated and, beside it, the user's own
setting for that size. Never convert between grinders ([Recipe § Grind
object](spec/03-recipe.md#grind-object)).

**12 · Store gear by `id`, and name it when you show it.** Store each Gear
object's `id` with the text the document gave beside it. When you show it, show
`names[<locale>].name` from your copy of the registry where the entry has one,
else the entry's `label`, and for an `id` your copy lacks, the document's
`label`. You SHOULD NOT compare a stored `label` with the registry's
([Vocabularies § Gear registry](spec/06-vocabularies.md#gear-registry)). Test
it: import a document carrying `{ "id": "hario-v60", "label": "Hario V60" }`,
change that entry's `label` in your copy of `gear.json`, and re-export. The
Gear object comes out as it went in, and your screen shows the new label.

## Producing — the export checklist

**1 · Emit canonical, locale-neutral identifiers.** Emit machine ids for
everything enumerable (`pour_over`, `washed`, `gram`). For gear the [gear
registry](spec/06-vocabularies.md#gear-registry) does not carry, emit
`id: "custom"` with a `label`, and `brand` and `model` where you know them,
rather than a slug of your own. For gear it does carry, emit its slug with a
`label`, and omit `brand` and `model` ([Recipe § Gear
object](spec/03-recipe.md#gear-object)).
The compact statement of all producer obligations is
[Versioning § Conformant producer](spec/07-versioning.md#conformant-producer).

**2 · Lint your output with the authoring schema.** The [authoring
variant](https://coffeejson.org/schema/authoring/1.0) rejects an unknown member
outside `ext`, an empty optional array, and a recipe without `bean_ref` beside
several beans. The gear registry is a lookup, not a schema rule:
`coffeejson validate --strict`, or `gearRegistryIssues` in `@coffeejson/core`,
also reports `brand` and `model` beside a gear `id` that is in
`registries/gear.json` ([Versioning § The published
schema](spec/07-versioning.md#the-published-schema)). Both are a producer lint
only. Never validate *imports* against them.

**3 · Do not emit reserved names. Put private data under `ext`.** Do not emit
the [reserved extensions](spec/07-versioning.md#reserved-extensions) as if
defined. The one exception is `ext`, keyed by your vendor identifier. Do not
invent bare members on spec entities.

**4 · Share from your own domain, and run a fallback page.** A share link lives
on your domain (`yourapp.example/r?d=…`). Run a fallback page that decodes
client-side and renders a preview ([Transport §
Deep-linking](transport.md#deep-linking-and-the-fallback-page)). Your page
SHOULD NOT log the `d` parameter ([Transport §
Privacy](transport.md#privacy-honestly)).

**5 · Prefer self-contained QR codes.** They work offline, and any
CoffeeJSON-aware scanner reads them, whatever the host ([Transport § QR
code](transport.md#qr-code)). Keep documents lean so the code stays scannable.
Trim content. Never truncate a document. A code printed on a coffee bag has its
own guidance ([Transport § Printed on a bag](transport.md#printed-on-a-bag)).

## Keeping the gear list current

[`registries/gear.json`](https://coffeejson.org/registries/gear.json) is the
gear list. Its `version` is the date of its last change.

- **Update by replacing the file.** Fetch the served copy and replace yours.
  The format version, the schemas and your code stay as they are, and every
  `id` you stored still resolves, because an `id` never changes.
- **Read what changed.** What each version added, and each id renamed with
  its old id kept as an alias, is in the
  [list of gear registry changes](../registries/CHANGELOG.md).
- **Build a closed list from the file** where a use needs one, such as
  constraining a model's output or filling a picker. Generate it when you
  build, never by hand, and list `custom` beside the canonical ids:

      jq '{ "enum": ([.gear[].id] + ["custom"]) }' gear.json

  Aliases are synonyms a producer should not emit, so a list for a producer
  leaves them out. A list for matching what arrives adds them:
  `[.gear[] | .id, .aliases[]?]`.

## Test against the repository

The [fixture corpus](../fixtures/README.md) is the executable contract:

- Every document in `fixtures/valid/` must import cleanly in your consumer.
- `fixtures/invalid/` documents are producer-gate rejections. Your *emitter*
  must never produce their shapes. Your importer stays lenient, per rule 6.
- [`fixtures/transport/scan-vectors.json`](../fixtures/transport/scan-vectors.json)
  pins your link intake, acceptance and rejection both.
- The [validator](https://coffeejson.org/validator/) checks any document
  in-browser against the schema.

Reference implementations live beside the spec. `@coffeejson/core` (TypeScript:
types, codec, a total `normalize`) and `@coffeejson/react` (renderer
components) are in this repository's `packages/`. `coffeejson-swift` covers
Apple platforms, and `coffeejson-python` (on PyPI as `coffeejson`) covers
Python. For their versions, see [Versioning § What you can rely on
today](spec/07-versioning.md#what-you-can-rely-on-today).

## List your implementation

[`registries/implementations.json`](../registries/implementations.json) lists
what implements CoffeeJSON (apps, hosted services, libraries, machines) and the
transport surfaces each one `reads` and `writes`. Fallback pages use the
reading half to offer "open in your app" handoffs. Something that only
*publishes* documents belongs there as much as something that only imports
them. A one-line pull request adds yours. An optional `icon`, a square image
added under the site's `public/showcase/` in the same pull request, appears
beside your name on the showcase. Registration buys visibility, never
interoperability.
