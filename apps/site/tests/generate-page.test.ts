// @vitest-environment jsdom

import { expect, test, vi } from "vitest";

const recipe = (instruction: string) =>
  JSON.stringify({
    coffeejson: "1.4",
    recipes: [
      {
        title: "Bench brew",
        coffee: { value: 20, unit: "gram" },
        water: { value: 300, unit: "gram" },
        steps: [{ at_s: 0, instruction }],
      },
    ],
  });
const preview = () => document.querySelector("#preview")!;
const type = (text: string) => {
  const input = document.querySelector<HTMLTextAreaElement>("#jsoninput")!;
  input.value = text;
  input.dispatchEvent(new Event("input", { bubbles: true }));
};

test("a document past a link's size keeps its preview, and is offered as a file", async () => {
  document.body.innerHTML = '<main id="app"></main>';
  await import("../src/pages/generate");
  type(recipe("short"));
  await vi.waitFor(
    () => expect(preview().textContent).toContain("Bench brew"),
    { timeout: 30_000 },
  );
  expect(preview().querySelector('a[href^="/r/?d="]')).not.toBeNull();

  type(recipe("x".repeat(9000)));
  await vi.waitFor(
    () => expect(preview().textContent).toContain("too large for a link"),
    { timeout: 30_000 },
  );
  expect(preview().textContent).toContain("Bench brew");
  expect(preview().querySelector('a[href*="?d="]')).toBeNull();
  expect(preview().querySelector('[data-save="file"]')).not.toBeNull();

  type(recipe("short"));
  await vi.waitFor(
    () => expect(preview().querySelector('a[href^="/r/?d="]')).not.toBeNull(),
    { timeout: 30_000 },
  );
});
