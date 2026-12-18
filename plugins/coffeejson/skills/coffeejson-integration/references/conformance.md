# Conformance, listing, and staying current

## Run the corpora before you believe your reader

| Corpus | What it proves | What passing means |
| --- | --- | --- |
| `fixtures/valid/` | Every conformant shape the format defines | Your **consumer** imports each one cleanly |
| `fixtures/invalid/` | The producer gate | Your **emitter** never produces these shapes. Your importer stays lenient about most of them |
| `fixtures/transport/scan-vectors.json` | Link intake, acceptance and rejection both | Your scanner or link handler gives each vector's stated outcome, and gives a rejection the vector's own stated reason |
| `fixtures/repair/repair-vectors.json` | How your reader reads a document that breaks a producer rule | Your reader gives each `document` the result it gives its `reads_as`, refuses each `refuse` vector for its stated reason, and computes the `extraction_yields` a vector states, if it computes any |

`fixtures/README.md` tables what each individual fixture exercises. Read them
when one fails.

**`invalid/` is not a rejection list for your importer.**

**A rejecting scan vector states its reason twice**, as a machine-readable
`kind` from the failure vocabulary and as prose. Assert on `kind`.

`fixtures/transport/bom-prefixed-file.json` is bytes. It proves your file
reader discards a byte-order mark.

## Validate what you emit

Validate against the runtime schema first, then the authoring schema. Both are
in `references/producing.md`, under Lint your output with the authoring schema.

**A carried raw is the half no typed layer checked.** If you overlay edits on
an imported document, a correct encoder does not make the result conformant.
Validate the bytes you actually emit.

## List your implementation

To add your entry, read `docs/integration-guide.md`, section List your
implementation. The `$comment` in `registries/implementations.json` states its
shape.

## Staying current when the format moves

**Read the policy.** `docs/spec/07-versioning.md`, section How the format
changes. The changelog's **Corrected** entries are what your reader checks on a
new minor.

### The update pass, when the format or an SDK has moved

1. **Establish the window.** Stamp both sides, meaning your own revision and
   the revision you are moving to. Discover your last-synced point rather
   than guess it. It is usually a lockfile, a pinned dependency, or the schema
   revision you vendored.
2. **Prove you are actually on the new revision** before you edit anything. The
   cheapest proof is a file or a symbol the window adds.
3. **Classify every change in the window into three buckets**, because they get
   three different treatments. Compile breaks, which the toolchain finds for
   you. Silent behavior changes, which nothing finds for you. Additive
   capabilities, which are opportunities rather than work.
4. **Find the impact sites by type, not by name.** Your own vocabulary collides
   with the format's, so searching for a field name returns every file that
   mentions coffee. Search for the SDK's own types and their members, list the
   sites with file and line, and state the expected order of magnitude.
5. **Walk each silent change by hand, and write down what a clean result looks
   like.** Record "nothing to do here because X, verified by Y" for the next
   update.
6. **Re-run the three corpora.**
7. **Re-pin the schema** you validate against, in the same change that carries
   whatever the new revision asks of your code.
8. **Sweep the additions, and adopt where you have a live gap.** Record what
   you considered and did not adopt, with the reason you verified.

- **A construction that still compiles is not a construction that was
  checked.** An optionality change often compiles at every call site and
  asserts something weaker afterwards. Read each one, and add a case that
  exercises the new shape.
- **A stored value with a derived meaning is a migration, not an edit.** If a
  column's semantics change, the installed base's rows do not change with it.
  That is a decision to surface, never a silent widening.
