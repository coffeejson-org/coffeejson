// @vitest-environment node

import { readFileSync } from "node:fs";
import { decodePayload } from "@coffeejson/core";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { documentTitle } from "../src/lib/embed-snippet";
import { jsonLines } from "../src/lib/json-lines";
import { docJsonLd } from "../src/lib/jsonld";
import { readerLocales } from "../src/lib/reader-locale";
import { App } from "../src/pages/r";
import {
  buildCorpusPage,
  buildIndex,
  type CorpusDoc,
  DENSE_URL,
  demoUrl,
  renderedContent,
} from "../tools/gen.mjs";

// The corpus shape of the bilingual fixture: one Japanese recipe with its
// publisher's own English.
const bag = JSON.parse(
  readFileSync(
    new URL("../../../fixtures/valid/bilingual-bag.json", import.meta.url),
    "utf8",
  ),
);
const doc = {
  coffeejson: "1.3",
  recipes: [
    {
      ...bag.recipes[0],
      author: { name: "Tetsu Kasuya" },
      based_on: "https://example.co.jp/46",
    },
  ],
};
const corpus: CorpusDoc[] = [
  {
    entry: {
      slug: "four-six",
      attribution: { source_label: "Example", transcribed: "2026-12-14" },
    },
    doc,
  },
];
const reading = (...languages: string[]) =>
  vi.stubGlobal("window", { navigator: { languages } });
afterEach(() => vi.unstubAllGlobals());

describe("the reader's languages", () => {
  it("are the browser's, and English after them because the site is English", () => {
    reading("ja-JP", "fr");
    expect(readerLocales()).toEqual(["ja-JP", "fr", "en"]);
  });

  it("are English alone in the build, whatever the machine speaks", () => {
    expect(readerLocales()).toEqual(["en"]);
  });
});

describe("the viewer", () => {
  const html = () =>
    renderToStaticMarkup(<App doc={doc} initialMode={{ kind: "view" }} />);

  it("shows an English reader the publisher's English", () => {
    reading("en-US");
    expect(html()).toContain("<h1>4:6 Method</h1>");
    expect(html()).toContain("third pour — sets strength");
  });

  it("shows a Japanese reader the original", () => {
    reading("ja-JP", "en-US");
    expect(html()).toContain("<h1>4:6メソッド</h1>");
    expect(html()).not.toContain("third pour");
  });

  it("shows a reader of neither the English", () => {
    reading("fr-FR");
    expect(html()).toContain("<h1>4:6 Method</h1>");
  });

  it("puts the language on show in the structured data", () => {
    reading("ja");
    expect(docJsonLd(doc)[0]).toMatchObject({ inLanguage: "ja" });
    reading("en");
    expect(docJsonLd(doc)[0]).toMatchObject({
      name: "4:6 Method",
      inLanguage: "en",
    });
  });
});

describe("the generated pages", () => {
  const html = buildCorpusPage(corpus[0]!.entry, doc);

  it("are in English where the publisher wrote it, and keep the original beside it", () => {
    expect(html).toContain('<html lang="en">');
    expect(html).toContain("<h1>4:6 Method</h1>");
    expect(html).toContain('"inLanguage":"en"');
    const original = html.slice(html.indexOf('<details class="original"'));
    expect(original).toMatch(/^<details class="original">\s*<summary>/);
    expect(original).toContain("as published, in Japanese</summary>");
    expect(original).toContain('lang="ja"');
    expect(original).toContain("4:6メソッド");
    expect(original).toContain("3投目 — 濃度を決める");
    expect(original).toContain("前半2投で甘さを、後半3投で濃度を決めます。");
  });

  it("carry no original for a document in one language", () => {
    const { localizations, ...mono } = doc.recipes[0]!;
    const page = buildCorpusPage(corpus[0]!.entry, {
      ...doc,
      recipes: [mono],
    });
    expect(page).not.toContain('class="original"');
    expect(page).toContain('<html lang="ja">');
  });

  it("list the recipe under its English title, and share the whole document", () => {
    const [entry] = buildIndex(corpus);
    expect(entry!.title).toBe("4:6 Method");
    const shared = decodePayload(entry!.payload);
    expect(shared.ok && shared.document).toEqual(doc);
  });

  it("count a changed translation as a changed page", () => {
    const edited = structuredClone(doc);
    edited.recipes[0]!.localizations.en.title = "The 4:6 Method";
    expect(renderedContent(JSON.stringify(edited))).not.toBe(
      renderedContent(JSON.stringify(doc)),
    );
  });

  it("name the document in English for an embed", () => {
    expect(documentTitle(doc)).toBe("4:6 Method");
  });
});

it("the demo code carries the whole document, compressed, under the density limit", () => {
  const [entry] = buildIndex();
  const url = demoUrl(entry!.payload);
  expect(url.length).toBeLessThanOrEqual(DENSE_URL);
  const payload = new URL(url).searchParams.get("d")!;
  expect(payload.length).toBeLessThan(entry!.payload.length);
  const [packed, plain] = [payload, entry!.payload].map((p) =>
    decodePayload(p),
  );
  expect(packed).toEqual(plain);
  expect(packed!.ok).toBe(true);
});

it("only the recipe's own steps are lines the curve can light", () => {
  const html = jsonLines(JSON.stringify(doc, null, 1));
  const marked = [...html.matchAll(/data-step="(\d+)"/g)].map((m) => m[1]);
  expect(marked).toEqual(["0", "1", "2"]);
});
