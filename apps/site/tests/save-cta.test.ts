// @vitest-environment jsdom

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { CoffeeJSONDocument } from "@coffeejson/core";
import { decodePayload, encodePayload } from "@coffeejson/core";
import { describe, expect, test, vi } from "vitest";
import { qrCode } from "../src/lib/qr";
import { qrUrlFor, saveCta, shareUrlFor, wireSaveCta } from "../src/lib/save";

// The save panel's QR button encodes the whole document into a self-contained
// `?d=` URL, compressed. A document can still be past QR's absolute ceiling, so
// the button has to have an answer for "this cannot be a QR" that is not silence.

const doc = (notes: string): CoffeeJSONDocument =>
  ({
    coffeejson: "1.0",
    recipes: [
      {
        title: "Bench brew",
        coffee: { value: 20, unit: "gram" },
        water: { value: 300, unit: "gram" },
        notes,
      },
    ],
  }) as CoffeeJSONDocument;

// The default second is a limit on the machine: the click draws a print-size PNG.
const WAIT = { timeout: 30_000 };

/** Mount the panel the way SaveCta does, and click one of its buttons. */
const clickSave = (d: CoffeeJSONDocument, action: string): HTMLElement => {
  const root = document.createElement("div");
  root.innerHTML = saveCta(d, { prominent: false });
  wireSaveCta(root, d);
  root.querySelector<HTMLButtonElement>(`[data-save="${action}"]`)!.click();
  return root;
};

test("the QR button renders a code for a document that fits", async () => {
  const root = clickSave(doc("short"), "qr");
  await vi.waitFor(
    () =>
      expect(root.querySelector("[data-qr-slot]")!.innerHTML).toContain("<svg"),
    WAIT,
  );
});

// Text that deflate cannot shorten, the same on every run.
const incompressible = (length: number): string => {
  let state = 1;
  let out = "";
  while (out.length < length) {
    state = (state * 48271) % 2147483647;
    out += String.fromCharCode(33 + (state % 90));
  }
  return out;
};

test("the QR button explains itself for a document no QR code holds", async () => {
  // An un-caught rejection here would leave the panel empty: a button that did
  // nothing, with no way for the reader to know why.
  const root = clickSave(doc(incompressible(4000)), "qr");
  const slot = root.querySelector("[data-qr-slot]")!;
  await vi.waitFor(
    () => expect(slot.textContent).toMatch(/too (large|big)/i),
    WAIT,
  );
  expect(slot.innerHTML).not.toContain("<svg");
  // The reader still has the link — only the QR cannot be drawn.
  expect(slot.textContent).toMatch(/copy link/i);
});

test.each([
  ["panel", { prominent: false }],
  ["row", { prominent: false, variant: "row" }],
] as const)(
  "past a link's size, the %s offers the file and no link",
  async (_, opts) => {
    const long = doc("x".repeat(9000));
    const root = document.createElement("div");
    root.innerHTML = saveCta(long, opts);
    wireSaveCta(root, long);
    for (const action of ["link", "share", "qr"])
      expect(root.querySelector(`[data-save="${action}"]`), action).toBeNull();
    expect(root.textContent).toContain(
      "This recipe is too large for a link or a QR code. Save the file and send that.",
    );
    expect(root.textContent).not.toContain("this page’s link");

    const createObjectURL = vi.fn(() => "blob:x");
    vi.stubGlobal(
      "URL",
      Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() }),
    );
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    root.querySelector<HTMLButtonElement>('[data-save="file"]')!.click();
    expect(createObjectURL).toHaveBeenCalledOnce();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    expect(await qrUrlFor(long)).toBeNull();
  },
);

const payloadOf = (url: string): string =>
  new URL(url).searchParams.get("d") ?? "";

test("Copy link stays the plain form while the code carries the compressed one", async () => {
  const d = doc("short");
  const writeText = vi.fn(async () => {});
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  clickSave(d, "link");
  await vi.waitFor(() =>
    expect(writeText).toHaveBeenCalledWith(
      `${location.origin}/r/?d=${encodePayload(d)}`,
    ),
  );
  vi.unstubAllGlobals();
  expect(payloadOf((await qrUrlFor(d))!)).not.toMatch(/^ey/);
});

describe("the published recipes", () => {
  const dir = join(import.meta.dirname, "../../../recipes");
  const published = readdirSync(dir)
    .filter((f) => f.endsWith(".json") && f !== "catalog.json")
    .map((f): [string, CoffeeJSONDocument] => [
      f,
      JSON.parse(readFileSync(join(dir, f), "utf8")),
    ]);

  test("each code's link is compressed, and reads back as its document", async () => {
    for (const [file, document] of published) {
      const url = (await qrUrlFor(document))!;
      expect(url.length, file).toBeLessThan(shareUrlFor(document)!.length);
      expect(decodePayload(payloadOf(url)), file).toEqual({
        ok: true,
        document,
      });
    }
  });

  test("each gets a code, but for one guide of several recipes", async () => {
    const without: string[] = [];
    for (const [file, document] of published)
      if ((await qrCode((await qrUrlFor(document))!)) === null)
        without.push(file);
    expect(without).toEqual(["sweet-bloom-brew-guides.json"]);
  });
});
