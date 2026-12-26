// @vitest-environment jsdom

import { expect, test } from "vitest";
import { byName } from "../src/lib/implementations";
import { saveCta } from "../src/lib/save";
import { showcaseBody } from "../src/pages/showcase";

const render = (html: string): HTMLElement => {
  const root = document.createElement("div");
  root.innerHTML = html;
  return root;
};

const names = (html: string, selector: string): string[] =>
  [...render(html).querySelectorAll(selector)].map((e) => e.textContent ?? "");

const alphabetical = (list: string[]): string[] =>
  [...list].sort((a, b) => a.localeCompare(b, "en"));

test("names sort as a reader reads them, not by code unit", () => {
  const list = ["Zed", "BrewSmart", "apron", "Brewlab"].map((name) => ({
    name,
  }));
  expect(byName(list).map((i) => i.name)).toEqual([
    "apron",
    "Brewlab",
    "BrewSmart",
    "Zed",
  ]);
});

test.each([
  ["the showcase cards", showcaseBody(), ".cards h3 a"],
  [
    "the save panel",
    saveCta({ coffeejson: "1.0" }, { prominent: false }),
    "details li a",
  ],
])("%s list implementations alphabetically", (_, html, selector) => {
  const listed = names(html, selector);
  expect(listed.length).toBeGreaterThan(1);
  expect(listed).toEqual(alphabetical(listed));
});
