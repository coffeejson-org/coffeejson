# Integration patterns

How your own domain or persistence model relates to the wire document.

## The constraint

A stateful product persists, queries and edits, and it holds data the format
has no concept of, such as a brew log or sync state. That state stays out of
the format by `docs/spec/01-overview.md`, section How the data is modeled. So a
wire type cannot be your persisted model.

Two costs decide every row of the table in `SKILL.md`.

**Mapping tax.** Every field you name by hand is named again in decode, model,
import, export, and the test that proves the emit conforms. You pay it per
field, and again every time the format adds one.

**Silent drops.** Anything you did not map is gone the moment you import, with
no rejection and no log. It looks like a working integration until someone
opens a document you round-tripped.

## The rows, and their consequences

### Pass-through

You still owe the intake rules, because a relay that forwards a payload it
never checked forwards other people's malformed input. Check the envelope,
apply the version gate if you gate at all, and keep the bytes verbatim rather
than re-serializing. Re-serializing changes key order, number spelling and
whitespace, so it breaks a signature or a cache key over the bytes.

### Wire types as the model

A fallback page fits here too. There is nothing to migrate and nothing to drop,
because you never projected. There is nowhere to hang your own data and usually
nothing to query on, so it stops working once the product is stateful.

### Document as an attachment

Your store cannot filter, sort or index on the wire fields, and an edit to one
decodes and re-encodes the whole document. That is fine for a small store read
one detail view at a time, and awkward for anything list-driven.

### On-demand read

This is a read mechanism for the attachment and the working-set rows. A field
nobody displays costs nothing, and a field displayed once per detail view costs
one decode.

### Working set plus carried raw

The row persists two things.

1. **A minimal set of native columns**, holding only what the product lists,
   sorts, filters or edits.
2. **The raw document bytes**, in one nullable column.

Everything else is never projected. It rides the raw and is read on demand.
Export is one call that decodes the raw, overlays the current values of the
columns you own, and encodes the result.

What this buys.

- **Fidelity.** Unknown and future fields round-trip for free.
- **A mapping tax you choose.** A field costs a column only when you need to
  query or edit it.
- **Native query and edit**, which the attachment row gives up.

What it asks of you.

- **One export seam.** The overlay is the single consistency point between the
  raw and the columns. Export logic scattered across call sites makes the two
  diverge, silently.
- **Early adoption.** A row imported before the raw column existed has no raw,
  and it never can. It falls back to a document rebuilt from columns, which is
  re-authoring and is disclosed as such. Add the column before the first import.
- **A conformance gate on what you emit.** Read `references/conformance.md`,
  under Validate what you emit.

### Direct mapping

Every product drifts into it by default, and it feels finished. The fields you
named work, the tests you wrote pass, and the loss shows up only in someone
else's product.

### Generated mapping

A code generator, or a protocol with a derived conformance, removes the mapping
tax and not the silent drops. It emits code for the fields the schema declares
at generation time, so a field the format adds later is absent until you
regenerate. It never substitutes for carrying the raw.

## Carry-raw, stated as a contract

The model declares which wire keys it is authoritative for.

**An owned key is authoritative from the typed value. Present wins, absent
strips. Every other key in the raw passes through verbatim, and an unowned
typed value never overwrites the raw.**

The two obvious alternatives are both wrong. Merging by "whatever is non-empty"
leaks a stale value forever once a user clears a field. Re-emitting only your
own columns rewrites the producer's document: a coffee that stated two processes
comes back stating one, and three credited parties come back as one name.

- **Ownership is per instance, not per type.** A row the user never edited owns
  nothing and rides its raw entirely. The same type, edited, owns the keys the
  edit touched. One library holds both.
- **Envelope members are not owned keys.** `generator` names the software that
  wrote the document, once for the whole file, so you pass it to the encode
  call.

To tell round-trip from re-authoring, read `docs/spec/01-overview.md`, section
Preservation on re-share.

## Where `ext` lands

`docs/spec/07-versioning.md`, section Reserved extensions, defines it.

- **Pass-through, wire types, attachment, on-demand read.** `ext` rides along
  for free, including other vendors' keys. You never touch a key that is not
  yours.
- **Working set plus carried raw.** `ext` rides the raw. If you author your own
  `ext` data you own that key and overlay it like any other. You still do not
  touch another vendor's key.
- **Direct mapping.** `ext` is dropped unless you mapped it, which means you
  silently strip other vendors' data out of every document you touch.
