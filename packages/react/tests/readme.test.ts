import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import "@coffeejson/react/styles.css";

const read = (name: string) =>
  readFileSync(new URL(`../${name}`, import.meta.url), "utf8");
const examples = [...read("README.md").matchAll(/```tsx\n([\s\S]*?)```/g)].map(
  (m) => m[1]!,
);

// The view of a view has no brewer, temperature or step time, and nothing says so.
test("no README name for what `normalize` returns is handed to CoffeeJSONView", () => {
  const views = examples.flatMap((e) =>
    [...e.matchAll(/const (\w+) = normalize\([^;]*\);/g)].map((m) => m[1]!),
  );
  expect(views).not.toEqual([]);
  for (const name of views)
    for (const e of examples)
      expect(e).not.toContain(`<CoffeeJSONView doc={${name}}`);
});

// The skin's custom properties are set on `.cj-view` alone, so that a page
// which sets its own there is not overridden on the card inside.
test("a README example that draws a part without CoffeeJSONView wraps it in .cj-view", () => {
  const rule = (selector: string) =>
    read("styles.css").split(`\n${selector} {`)[1]!.split("}")[0]!;
  expect(rule(".cj-view")).toContain("--cj-bg:");
  expect(rule(".cj-card")).not.toMatch(/--cj-[\w-]+:/);
  const alone = examples.filter(
    (e) =>
      e.includes('from "@coffeejson/react"') &&
      !e.includes("<CoffeeJSONView") &&
      /<(RecipeCard|BeanCard|BrewAlong|StepList)\b/.test(e),
  );
  expect(alone).toHaveLength(3);
  for (const e of alone) expect(e).toContain('<div className="cj-view">');
});
