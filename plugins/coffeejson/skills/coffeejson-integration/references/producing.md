# Producing, meaning writing documents out

The normative build order is `docs/integration-guide.md`, section Producing,
and the compact statement of what a producer owes is
`docs/spec/07-versioning.md`, section Conformant producer. This page walks the
six steps and says what each looks like in code.

## 1. Emit canonical, locale-neutral identifiers

- **Units are identifiers, never symbols.**
- **URL-valued fields are in URI form.**
- **The linking members are emitted in Unicode NFC.**
- **A derived step label is emitted as absent.**

`docs/spec/07-versioning.md`, section Conformant producer, defines URI form and
names the linking members. `docs/spec/03-recipe.md`, section The derived-label
rule, says which labels are derived.

## 2. Lint your output with the authoring schema

| Schema | What it is for |
| --- | --- |
| `docs/schema/coffeejson-1.0.schema.json` | The runtime producer gate for the current minor |
| `docs/schema/coffeejson-1.0.authoring.schema.json` | A strict lint on what you author, generated from the first |

The authoring variant closes every object, rejects empty optional arrays, and
requires `bean_ref` on every recipe once a document carries more than one bean.
`coffeejson validate --strict` adds a lookup of each gear `id` in
`registries/gear.json`, because no schema lists gear. With no install, run it
as `npx @coffeejson/cli validate --strict <file>`. Together they catch
mistakes the open runtime schema accepts in silence.

- **A typo'd field name**, which every consumer would otherwise ignore forever,
  exactly as the forward-compatibility contract obliges them to.
- **An empty emission** where the producer should simply have omitted the
  member.
- **A recipe left unlinked** when a second coffee joined the document and
  co-location stopped associating anything.
- **`brand` or `model` on gear whose `id` the registry carries**, which can only
  drift from the registry entry.

Run it in your build.

## 3. Do not emit reserved names, and put private data under `ext`

`docs/spec/07-versioning.md`, section Reserved extensions, names the growth
areas and gives the shape of `ext`. Read it before you add a member of your own.

## 4. Share from your own domain, and run a fallback page

A share link lives on your domain, in the shape
`https://yourapp.example/r?d=<base64url payload>`.

The payload rides in the **query**, never the fragment.

Prefer `https://` over a custom URI scheme for anything shared.

**Compress**, as `docs/transport.md`, section Encoding, says. Adopt it one
surface at a time rather than blocking on it.

**The fallback page is effectively required.** Before you build it, read
`docs/transport.md`, section Deep-linking and the fallback page.

- **It should not log the `d` parameter.** `docs/transport.md`, section Privacy,
  states it plainly. It also covers a payload that must never reach a server.
- **It reads any host's payload**, not only its own, for the same reason a
  scanner does.

## 5. Choose the QR form deliberately

To choose between a self-contained and a hosted code, read `docs/transport.md`,
section QR code. Keep documents lean so the code stays scannable. Trim content
rather than truncating a document.

## 6. Map a flat coffee onto one origin item

A model that keeps one producer or one elevation on the coffee itself writes
it on one origin item. It writes a list of varieties as the bean's
`varietals`. Read `docs/integration-guide.md`, section Producing, step 6,
before you write an elevation whose text gives no number.

**`producer` and `altitude` on the bean itself are unknown members.** Every
reader ignores them, so a coffee written that way arrives with neither.

## The file and HTTP bindings, on the write side

**File.** Read `docs/transport.md`, section File. A file **must not** begin with
a byte-order mark, which means checking whatever writes it rather than assuming.

**HTTP.** Read `docs/transport.md`, section HTTP.

For what one or several `recipes` and `beans` mean, read
`docs/spec/02-envelope.md`, section Single vs. multiple recipes and section
Association (co-location).

## Before you call the producer done

- Every document you emit is conformant, by `docs/spec/07-versioning.md`,
  section Conformant document.
- The authoring schema passes in your build.
- The documents you emit round-trip through your own importer, if you have one.
- `references/conformance.md` for the corpora and the registry listing.
