# Consuming, meaning reading documents in

The normative build order is `docs/integration-guide.md`, section Consuming.
This page walks the same steps and says what each one looks like in code,
plus the two things an importer most often gets wrong, which are the failure
names and the version gate.

## 1. Accept the intake channels you have

A second channel never changes your parser.

| Form | What arrives | Where the rules are |
| --- | --- | --- |
| Share URL | `https://<host>/r?d=<base64url payload>` | `docs/transport.md`, section Share URL |
| QR code | Text that is that URL, or a hosted URL that resolves to a document | `docs/transport.md`, section QR code |
| File | A `.json` or `.coffeejson` file, media type `application/vnd.coffeejson+json`; accept both extensions | `docs/transport.md`, section File |
| HTTP | A response body that is the document | `docs/transport.md`, section HTTP |

Keep one envelope check that every channel funnels into, so a file import and a
link import never answer differently about the same document.

## 2. Extract from any host

Before you write a scanner or a link handler, read `docs/transport.md`, section
Accepting links from any host.

## 3. Decode exactly, and reject exactly

The algorithm is normative in `docs/transport.md`, section Encoding. Implement
it from there. The order matters, and each step is a different rejection.

1. **Is this a URL at all?**
2. **Is the scheme `http` or `https`?** This check comes before the payload is
   read.
3. **Read `?d=` from the query.**
4. **Base64-decode to bytes.** Read either Base64 alphabet, with or without
   padding, and ignore ASCII whitespace. In JavaScript remove the whitespace,
   translate `-_` to `+/` and re-pad to a multiple of four.
5. **Dispatch on the first decoded byte, and commit to that branch.** The
   test is in `docs/transport.md`, section Compression.
6. **Inflate under a bound**, stopping past 8192 output bytes.
7. **Decode the bytes as UTF-8**, then parse JSON.
8. **Check the envelope**, which is the version gate and then the collections.

Four ways implementations get step 5 and 6 wrong, all of them caught by the
scan vectors.

- **Testing for the byte `0x78` rather than the nibble.**
- **Parsing first and inflating on failure.**
- **Reading only one form.**
- **Inflating fully and measuring afterwards.**

**Never count encoded characters.** The 8192-byte cap is on the decoded JSON
document.

**The cap does not apply to the HTTP binding.** It exists because a payload in
a URL has to survive a URL.

**Reading a file, discard a leading byte-order mark.** Reach for a reader that
does this rather than calling a bare JSON parse, which throws on the mark.

## The twelve failure reasons

Every rejection an intake gives is one of these twelve names.

| Name | What it means |
| --- | --- |
| `no_payload` | No `d` parameter, or an empty one |
| `malformed_base64` | Characters outside both Base64 alphabets, other than ASCII whitespace |
| `unrecognized_encoding` | The first decoded byte is neither `{` nor a zlib header |
| `damaged_compression` | A zlib stream that did not survive the wire |
| `too_large` | Past the 8192-byte cap, as sent or after inflating |
| `not_utf8` | The bytes are not text |
| `not_json` | Text, but not JSON |
| `not_a_document` | JSON, but no usable `coffeejson` member |
| `unsupported_version` | A major your build does not read |
| `empty_document` | Neither `beans` nor `recipes` holds an object |
| `not_a_url` | A scan that is not a URL at all. Scanned input only |
| `not_http` | A URL of another scheme. Scanned input only |

- **Do not collapse them.** One shared message tells the person holding the link
  nothing.
- **These are decode failures only.** A document that decoded and failed your own
  rules belongs to a vocabulary of your own.
- **Each SDK spells them in its own idiom.** The per-language spellings are in
  `docs/integration-guide.md`, in the same table that defines the names.

## 4. Gate on the major version only

For a newer minor or a newer major, read `docs/spec/07-versioning.md`, section
The version gate. For any other major your build does not read, and for the
form of the marker, read `docs/spec/02-envelope.md`, section `coffeejson`.

Both reference SDKs implement the gate as **equality against the single major
the build carries**, rather than as a ceiling. A build implements the majors it
carries and it carries exactly one, so an older major is a different set of
rules and not a subset of this one. State which major you read; do not imply a
range you have not implemented.

**Every other spelling is rejected.** The wire grammar is `MAJOR.MINOR`. `1`,
`1.0.0`, `v1.0` and a prefixed or padded spelling are all `unsupported_version`.

The gate runs before the envelope's other checks. A newer major's envelope is
not yours to judge.

The gate, then the members, as a sketch:

```text
marker = document["coffeejson"]
if marker is absent or not a string:              refuse not_a_document
if marker does not match MAJOR.MINOR:             refuse unsupported_version
if major(marker) != BUILD_MAJOR:                  refuse unsupported_version
for each member the build reads:
    if the member is blank text shown to a person:   treat it as not stated
    else if it is present with its own JSON type:    read it
    else if the spec's repair table repairs it:      read the repair
    else:                                            treat it as not stated
never branch on minor(marker)
```

A later minor is read with the same code. What the document carries is the
members present, never the minor it declares.

## 5. Never gate imports on schema validation

`docs/spec/07-versioning.md`, section The published schema, gives the reason.
The fallback rules in `docs/spec/06-vocabularies.md` govern import.

You may validate an import for diagnostics. You may not reject on the result.

## 6. Ignore the unknown, and fall back per vocabulary

Unknown *values* of known fields follow each vocabulary's stated fallback, and
the index table in `docs/spec/06-vocabularies.md` lists every one.

Never fold an unrecognized token into `other` where the fallback does not say
so.

A member of the wrong JSON type, or an array element of the wrong type, is
ignored the same way, and a document is never refused over one.
`docs/spec/07-versioning.md`, section Repairs, lists the repairs and the only
reasons to refuse a whole document.

## 7. Convert units, or treat the measurement as absent

For the units and their conversions, read `docs/spec/06-vocabularies.md`,
section Units.

Brew water is the one quantity that may be stated by volume. Count 1 mL of it
as 1 g, for a ratio, a scale target or a comparison, and nowhere else. Keep
`milliliter` when you emit the document again. For what your own density model
may still show, read `docs/spec/03-recipe.md`, section Water quantity.

When a quantity states a minimum or a maximum instead of a value, read
`docs/spec/03-recipe.md`, section Stated windows.

## 8. Preserve step order, and show what you do not model

Read `docs/spec/03-recipe.md`, section Mixed-capability consumers, before you
drop or reorder a step.

## 9. Resolve association by the one rule

Before you link a recipe, read `docs/spec/02-envelope.md`, section Association
(explicit reference). For a tasting, read section Association (a tasting's
recipe and coffee).

The match is byte-exact. A reader that normalizes on its own side is guessing
at what the producer meant.

## 10. Preserve on re-share

Before you re-emit a document you imported, read `docs/spec/01-overview.md`,
section Preservation on re-share, which tells round-trip from re-authoring.
`references/patterns.md` is how a storage model makes round-trip possible.
