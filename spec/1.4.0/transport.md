# Transport

This document describes the recommended *bindings*, ways to move a
[document](02-envelope.md) that interoperate cleanly. They are
conventions, not part of the core format. A producer is free to use any of them
or none.

Four bindings are described here:

| Binding | Best for | Infra |
| --- | --- | --- |
| [File](#file) | Backup, library export, attachments | none |
| [Share URL](#share-url) | Sharing one recipe over any channel | a fallback page |
| [QR code](#qr-code) | Print, in-person, bag-to-cup | none |
| [HTTP](#http) | A catalog, or an endpoint that already exists | a server |

All four carry the **identical payload**, the same JSON document.

## File

A document can be written to a file with the media type
[`application/vnd.coffeejson+json`](07-versioning.md#media-type). The
[extension](07-versioning.md#file-extension) is `.json`, the canonical
one, or `.coffeejson`, which a producer **MAY** write where a platform types a
file by its extension. A consumer **MUST** accept both, and neither changes the
document.

- A file **MUST** be encoded in UTF-8 and **MUST NOT** begin with a byte-order
  mark ([RFC 8259 § 8.1](https://www.rfc-editor.org/rfc/rfc8259#section-8.1)).
  A consumer that meets one **SHOULD** discard it and read the rest, and **MUST
  NOT** reject the document for the mark alone. Some editors and runtimes write
  one without asking.
- On platforms that route files **by type** with a user chooser, the file is
  also the app-neutral handoff. Any app that claims the type can receive it,
  and the *recipient* picks which.

## Share URL

A document can be made **self-contained** inside a URL by carrying the whole
payload in a query parameter:

```
https://<host>/r?d=<base64url( utf8( document-JSON ) )>
```

For example:

```
https://coffeejson.org/r?d=eyJjb2ZmZWVqc29uIjoiMS4wIiwicmVjaXBlcyI6W3sidGl0bGUiOiJFdmVyeWRheSBWNjAiLCJjb2ZmZWUiOnsidmFsdWUiOjE1LCJ1bml0IjoiZ3JhbSJ9LCJ3YXRlciI6eyJ2YWx1ZSI6MjUwLCJ1bml0IjoiZ3JhbSJ9fV19
```

which decodes to:

```json
{
  "coffeejson": "1.0",
  "recipes": [
    {
      "title": "Everyday V60",
      "coffee": { "value": 15, "unit": "gram" },
      "water": { "value": 250, "unit": "gram" }
    }
  ]
}
```

The payload rides in the **query**, never the fragment. Chat and social
clients linkify a URL only up to `#`, so a fragment-carried document is
dropped at the tap. Nothing defines or emits a fragment form. A consumer
parses `?d=` and nothing else.

**Prefer `https://` links over custom URI schemes for sharing.** Clients
reliably linkify only `http(s)://`. A custom scheme (`myapp://…`) is commonly
left un-linkified or truncated. Reserve custom schemes for in-app or on-device
handoffs.

### Accepting links from any host

A consumer that scans QR codes or accepts pasted or shared links **SHOULD**
attempt payload extraction on **any** `http(s)` URL. It parses the URL, reads
the `d` query parameter, and decodes it per [Encoding](#encoding). The host
names who serves the [fallback page](#deep-linking-and-the-fallback-page). It
does not limit who can read the payload. A scanner that reads only its own
domain sends every other producer's QR code to the browser.

A scanner hands you text, and that text is often not a URL. Make two checks
before you read the payload. First reject text that is not a URL. Then reject a
URL that is not `http(s)`. A `javascript:` or `data:` URL can carry a
well-formed payload, and a consumer that opens such a URL can run it.

The reference implementations do all of this in one call: `decodeScanned(text)`
in `@coffeejson/core`, `ShareLink.importDocument(fromScanned:)` in
`coffeejson-swift`, and `decode_scanned(text)` in `coffeejson-python`.

Test your link intake against the [scan
vectors](https://github.com/coffeejson-org/coffeejson/blob/1.4/fixtures/transport/scan-vectors.json). Each rejecting vector
carries a `kind`, the name of that failure in the [failure
vocabulary](https://github.com/coffeejson-org/coffeejson/blob/1.4/docs/integration-guide.md).

### Privacy, honestly

- When a share link opens **app-to-app** on a device (platform app
  association), the operating system hands the URL to the app directly. The
  payload takes no server round-trip.
- Under the query binding, the payload **does** reach the fallback host when
  the link is opened in a browser. That happens with no app installed, or in an
  in-app browser that bypasses app association.
- A host that serves a fallback page **SHOULD NOT** log the `d` parameter.
- A producer that cannot let a payload reach any server does not put it in a
  URL. It uses the [file binding](#file). A file never leaves the device unless
  the user sends it.

### Encoding

- **A payload is `base64url(JSON)` or `base64url(zlib(JSON))`.** The JSON
  document is serialized as UTF-8, optionally compressed with **zlib** ([RFC
  1950](https://www.rfc-editor.org/rfc/rfc1950)), then encoded with URL-safe
  Base64 ([RFC 4648 §5](https://www.rfc-editor.org/rfc/rfc4648#section-5): `-`
  and `_` instead of `+` and `/`), with padding `=` omitted. See
  [Compression](#compression).
- **A producer MAY emit either form, and SHOULD compress.** Without
  compression, a chat client can truncate the link, and the document can be too
  large for a scannable QR code. A producer that cannot compress is still
  conformant.
- **A consumer MUST read both forms.**
- **A consumer reads either Base64 alphabet and ignores ASCII whitespace.**
  Mail clients, chat apps and text recognition wrap and re-encode a long link.
  So a consumer removes every ASCII whitespace character (space, tab, line
  feed, form feed, carriage return) from the payload, reads `+` and `/` as `-`
  and `_`, and ignores trailing `=` padding. Any other character makes the
  payload malformed.
- **A consumer MUST form-decode the query before it reads the payload.** So a
  bare `+` is a space, and the standard alphabet survives in a link only
  percent-encoded. A producer still emits base64url without padding.
- **Decoding MUST be UTF-8-aware.** In JavaScript, remove ASCII whitespace,
  translate `-_` → `+/`, and re-pad to a multiple of four. Base64-decode to *bytes*. Decompress if
  the first byte says so. Then decode the resulting bytes with
  `TextDecoder("utf-8")`. `atob` output read directly as text yields Latin-1
  and mangles any non-ASCII title.
- **A zero-byte inflate is a parse failure, not a compression failure.** A
  well-formed zlib stream that inflates to nothing fails at the parser, like
  any other payload that is not JSON.
- Compression roughly halves a real document, and the saving grows with the
  document.
- A consumer **MUST** reject a payload that is malformed Base64 or carries an
  unrecognized encoding. It **MUST** also reject one that decodes to invalid
  JSON or yields a JSON document larger than **8192 bytes**, the normative size
  cap and a guard against pathological input.
- **The cap is enforced on the JSON document, so a compressed payload MUST be
  decompressed under a bound.** Stop past 8192 output bytes and reject. Never
  decompress fully and measure afterwards. The encoded length bounds a plain
  document. A kilobyte of compressed payload can carry megabytes of output.

### Deep-linking and the fallback page

How a URL opens a specific app is a platform concern (deep-link /
app-association mechanisms), outside the scope of CoffeeJSON. Two
consequences shape what a share link can do:

- **Routing is per-app, so a share link is the producing app's link.** Platform
  app association (Apple Universal Links, Android App Links) binds a **domain
  to a fixed set of apps**, never a content type to "whichever app handles
  CoffeeJSON." A self-contained link lives on the producing app's (or a format
  host's) domain. The [file binding](#file) lets a recipient choose their app.
- **The fallback page is effectively required, not optional.** Chat and
  social clients routinely open links in **in-app browsers** that bypass app
  association and never reach the app. A page at `/r` that decodes the
  payload client-side, renders a read-only preview, and offers explicit
  open/save actions is the only recovery for that case and for recipients
  with no app. Under the query binding it can also render a server-side
  preview (for example link-unfurl cards) if the operator chooses.

A **format host** serves that page for any producer's links, so a producer needs
no domain of its own. `https://coffeejson.org/r` is one:
`https://coffeejson.org/r?d=…` opens a document from any producer, with no
registration. Printed codes carry that address, so it stays, with its `d`
parameter and both [payload forms](#encoding). The page decodes the document in
the browser, and neither stores nor logs the payload. Its web server receives the
payload in the request, as every host's does
([Privacy](#privacy-honestly)).

## QR code

A QR code encodes the **same payload** as the share URL: either the
self-contained `https://…/r?d=…` URL or, for print reliability at higher data
density, a short hosted URL that resolves to the document.

- A **self-contained QR** needs no infrastructure. The document travels in the
  ink. A scan with a phone camera opens the fallback page, which renders the
  recipe. An app that scans it can decode the payload offline, with no
  registration, from [any host's](#accepting-links-from-any-host) code. The
  cost is a denser code as the payload grows.
- A **hosted-URL QR** stays sparse and is updatable after printing. The cost
  is a resolver and a network connection to fetch the document. A reader that
  does not fetch tells the user that the code points at a hosted document it did
  not open.

The choice is the producer's. The binding is host-agnostic. A roaster prints
the QR against its **own domain** if it wants the scan to land on its page, or
against a neutral [format host](#deep-linking-and-the-fallback-page).

### Printed on a bag

The label on a bag is small, curved and glossy, and a kitchen often has a poor
connection. This section says how a producer chooses what the document on a bag
holds.

- **One coffee.** A producer **SHOULD** put exactly one bean in a bag document.
  Every recipe beside it is then for that coffee by
  [co-location](02-envelope.md#association-co-location).
- **A recipe is optional.** A document that states the coffee and nothing else
  is complete. A reader that scans one has a coffee and nothing to brew from
  it, and that is not a failed scan.
- **Carry what the label does not.** The label already prints the coffee's
  name, its tasting notes and its story for a person to read. The code carries
  what an application cannot read off a label: the coffee's identity as fields,
  the roast date of the batch, the [rest window](04-bean.md#rest-window),
  and the brew numbers. A producer **SHOULD** leave `description` and
  `roaster_notes` out of a printed code. The bean's
  [`url`](04-bean.md#fields), the roaster's product page, is where a reader
  finds that prose. Prose adds more bytes than recipes do.
  A Base64 payload can use only byte mode, which holds 2953 bytes at the lowest
  error correction and 2331 at the next level. A label rarely has room for a
  code that size, 177 modules on a side. This choice applies to the printed
  code only. The same coffee published as a file or over HTTP keeps its prose.
- **State `roast_date` only on a code printed for one batch.** A code reused
  from one batch to the next **SHOULD** omit it. `rest_days` is the coffee's
  own claim and stays either way.
- **Mark the recipe you recommend.** Where the bag carries recipes, use
  [`recommended`](03-recipe.md#recommended).
- **Self-contained and compressed.** A bag can outlast the host that serves its
  link. A producer **SHOULD** print the self-contained form and **SHOULD**
  [compress](#compression) it. For a hosted code, see [HTTP](#http).

A bag with one recommended recipe and one more:

```json
{
  "coffeejson": "1.1",
  "beans": [
    {
      "name": "Nano Challa",
      "roaster": { "name": "Example Roastery" },
      "origin": { "type": "single", "items": [{ "country": "ET", "region": "Guji" }] },
      "process": ["washed"],
      "roast_level": "light_medium",
      "roast_date": "2026-06-20",
      "rest_days": { "min": 7, "max": 45 }
    }
  ],
  "recipes": [
    {
      "title": "Roaster's V60",
      "method": "pour_over",
      "recommended": true,
      "brewer": { "id": "hario-v60" },
      "coffee": { "value": 15, "unit": "gram" },
      "water": { "value": 250, "unit": "gram" },
      "water_temp": { "value": 94, "unit": "celsius" }
    },
    {
      "title": "French Press",
      "method": "french_press",
      "brewer": { "id": "french-press" },
      "coffee": { "value": 30, "unit": "gram" },
      "water": { "value": 500, "unit": "gram" },
      "water_temp": { "value": 96, "unit": "celsius" }
    }
  ]
}
```

Compressed, that document makes a URL of 487 characters on
`coffeejson.org`. Two [scan vectors](https://github.com/coffeejson-org/coffeejson/blob/1.4/fixtures/transport/scan-vectors.json)
pin these shapes: `bag-bean-only` is a bag with no recipe, and
`bag-recommended` is this document as a compressed code.

## HTTP

A document can be served over HTTP at a URL, like any other resource.

- A producer sends
  [`application/vnd.coffeejson+json`](07-versioning.md#media-type) as the
  `Content-Type`. The body is plain JSON. This binding adds no Base64 and no
  encoding of its own; how the bytes are compressed on the wire is HTTP's
  business, not the format's.
- A consumer fetches the body, parses it, and then applies exactly what it
  applies to a decoded payload: the same envelope rules, in the same order,
  reported in the same [failure vocabulary](https://github.com/coffeejson-org/coffeejson/blob/1.4/docs/integration-guide.md).
  `checkEnvelope(value)` in `@coffeejson/core` is that step.
- **The 8192-byte cap does not apply here.** A fetched body is bounded by
  whatever bounds the client's other responses.
- A [hosted-URL QR](#qr-code) resolves to exactly this.

A hosted document can be corrected after the link is shared, so printed matter
that points at it stays current. It stops working when its host does, or when
the reader is offline. A producer can offer the hosted and the self-contained
form of one document.

## Compression

Compression covers the payload of a share URL or QR code and nothing else. A
document in a file, an HTTP body, a clipboard, or a `.json` attachment is plain
JSON, unchanged.

**Why zlib.** The low nibble of its first byte is always 8, so a zlib stream
can never begin `{`. Raw DEFLATE gives no such guarantee.

**The discriminator.** The two forms are told apart by **one byte, after the
Base64 decode**. A consumer **MUST** commit to the branch that byte selects:

- A decoded payload whose first byte is `{` (0x7B) is an uncompressed JSON
  document. This form is legal permanently. No link ever minted changes
  meaning.
- A decoded payload whose first byte has a **low nibble of 8** and whose
  first two bytes satisfy zlib's own header check is a zlib stream. That
  check is `(b0 << 8 | b1) % 31 == 0`, with the preset-dictionary bit clear —
  `(b1 & 0x20) == 0`. Decompress it under a bound (see
  [Encoding](#encoding)), then parse the result.
- A decoded payload that begins with **any other byte** is an unrecognized
  encoding. A consumer **MUST** reject it (the same class as malformed
  Base64), and never attempt to parse or guess.

Two rules:

- **Test the nibble, not the byte.** Every common compressor emits `0x78`, a
  32-KiB window, but a producer with a smaller window legitimately emits `0x08`
  through `0x68`. A consumer that tests for `0x78` exactly rejects a valid
  payload.
- **Never parse first and fall back on error.** That turns a malformed payload
  into a guess about its encoding.

**What a reader needs.** A share-link consumer needs a Base64 decoder, a zlib
inflate, and a JSON parser. Every browser ships `DecompressionStream`, and
every server runtime and mobile platform has an equivalent.
