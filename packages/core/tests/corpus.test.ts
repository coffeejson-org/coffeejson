import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "vitest";
import { decodePayload, encodePayload } from "../src/codec";
import { summary, unitSymbol } from "../src/format";
import { normalize } from "../src/normalize";

const root = fileURLToPath(new URL("../../..", import.meta.url));
const docsIn = (dir: string): [string, unknown][] =>
  readdirSync(join(root, dir))
    .filter((f) => f.endsWith(".json") && f !== "catalog.json")
    .map((f) => [
      join(dir, f),
      JSON.parse(readFileSync(join(root, dir, f), "utf8")),
    ]);

const corpus = [...docsIn("fixtures/valid"), ...docsIn("recipes")];

test("corpus is non-empty (paths still valid)", () => {
  expect(corpus.length).toBeGreaterThan(10);
});

test("every corpus document round-trips encode→decode byte-identically", () => {
  for (const [name, doc] of corpus) {
    const r = decodePayload(encodePayload(doc));
    expect(r.ok, name).toBe(true);
    if (r.ok)
      expect(JSON.stringify(r.document), name).toBe(JSON.stringify(doc));
  }
});

// Compared as text: 93.200000000000003 and 93.2 parse to one number, so a
// comparison of values cannot see the long form.
test("a payload writes every corpus number as the shortest decimal with its value", () => {
  const numbersIn = (json: string) =>
    json
      .replace(/"(?:\\.|[^"\\])*"/g, '""')
      .match(/-?\d+(?:\.\d+)?(?:[eE][-+]?\d+)?/g) ?? [];
  let seen = 0;
  for (const [name, doc] of corpus) {
    const source = numbersIn(readFileSync(join(root, name), "utf8"));
    const payload = Buffer.from(encodePayload(doc), "base64url").toString();
    expect(numbersIn(payload), name).toEqual(
      source.map((n) => String(Number(n))),
    );
    seen += source.length;
  }
  expect(seen).toBeGreaterThan(500);
});

test.each([
  ["93.2", "93.2"],
  ["93.20", "93.2"],
  ["93.200000000000003", "93.2"],
  ["18.0", "18"],
  ["0.30000000000000004", "0.30000000000000004"],
])("a document's %s is shared as %s", (written, shared) => {
  const doc = JSON.parse(
    `{"coffeejson":"1.3","recipes":[{"title":"T","ext":{"n":${written}}}]}`,
  );
  expect(Buffer.from(encodePayload(doc), "base64url").toString()).toContain(
    `"n":${shared}}`,
  );
});

test("every corpus document normalizes to renderable content", () => {
  for (const [name, doc] of corpus) {
    const n = normalize(doc);
    expect(n.recipes.length + n.beans.length, name).toBeGreaterThan(0);
    for (const r of n.recipes) expect(typeof r.title, name).toBe("string");
  }
});

test("every corpus recipe yields a non-empty summary", () => {
  for (const [name, doc] of corpus)
    for (const r of normalize(doc).recipes)
      expect(summary(r).length, name).toBeGreaterThan(0);
});

// Any object carrying a string `unit` is a measurement, wherever it sits in the
// tree. This walks the raw JSON, not the view-model, because normalize() drops
// what it cannot read and the question is what the display layer cannot show.
function unitsIn(value: unknown, into: Set<string>): Set<string> {
  if (Array.isArray(value)) {
    for (const v of value) unitsIn(v, into);
    return into;
  }
  if (typeof value === "object" && value !== null) {
    const o = value as Record<string, unknown>;
    if (typeof o["unit"] === "string") into.add(o["unit"]);
    for (const v of Object.values(o)) unitsIn(v, into);
  }
  return into;
}

// Must stay empty: an entry here is a measurement that silently disappears from
// every card, export and summary that touches it.
const UNDISPLAYABLE_CORPUS_UNITS: string[] = [];

test("the corpus uses no measurement unit the display layer cannot render", () => {
  const used = new Set<string>();
  for (const [, doc] of corpus) unitsIn(doc, used);
  expect(used.size).toBeGreaterThan(3); // the walk actually found measurements
  const undisplayable = [...used].filter((u) => unitSymbol(u) === "").sort();
  expect(undisplayable).toEqual([...UNDISPLAYABLE_CORPUS_UNITS].sort());
});

test("every corpus recipe's summary qualifies each magnitude with a unit", () => {
  for (const [name, doc] of corpus)
    for (const r of normalize(doc).recipes) {
      const s = summary(r);
      for (const part of s.split(" · ")) {
        // A part is a ratio ("1:15", "≈1:16.7") or "<magnitude> <symbol>[ label]".
        if (/^≈?1:/.test(part)) continue;
        expect(part, `${name} → ${JSON.stringify(s)}`).toMatch(/^[\d.–+≤]+ \S/);
      }
    }
});

// A ratio and not a time, so the machine's load cancels out. It is about 2, and
// was 12 to 18 when the Base64 text became bytes one mapped character at a time.
test("decoding the corpus costs about what the platform's own steps cost", () => {
  const payloads = corpus.map(([, doc]) => encodePayload(doc));
  const fastest = (work: (payload: string) => unknown) =>
    Math.min(
      ...Array.from({ length: 20 }, () => {
        const start = performance.now();
        for (const payload of payloads) work(payload);
        return performance.now() - start;
      }),
    );
  const platform = fastest((payload) =>
    JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(
        Buffer.from(
          atob(payload.replace(/-/g, "+").replace(/_/g, "/")),
          "latin1",
        ),
      ),
    ),
  );
  expect(fastest(decodePayload) / platform).toBeLessThan(6);
});
