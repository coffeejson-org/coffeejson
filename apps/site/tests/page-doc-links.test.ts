import { expect, test } from "vitest";
import { agentsBody } from "../src/pages/agents";
import { embedBody } from "../src/pages/embed";
import { implementationsBody } from "../src/pages/implementations";
import { landingBody } from "../src/pages/landing";
import { registriesBody } from "../src/pages/registries";
import { gearBody, varietalsBody } from "../src/pages/registry-lists";
import { showcaseBody } from "../src/pages/showcase";
import { docPageUrls, SERVED_MD, SITE_URL } from "../tools/gen.mjs";

// The site serves each doc twice under /docs/: as Markdown at its exact path
// (the SERVED_MD set), and as a page at that path without `.md`, the indexes
// at `/docs/` and `/docs/spec/` included. It serves no `.html` copy, so a
// prerendered page linking `/docs/integration-guide.html` breaks, as the
// implementations page once did. Reading each page's own hrefs catches it.
const pages: [string, () => string][] = [
  ["/", landingBody],
  ["/implementations/", implementationsBody],
  ["/showcase/", showcaseBody],
  ["/agents/", agentsBody],
  ["/embed/", embedBody],
  ["/registries/", registriesBody],
  ["/gear/", gearBody],
  ["/varietals/", varietalsBody],
];

const served = new Set([
  ...SERVED_MD.map((p: string) => `/${p}`),
  ...docPageUrls().map((u) => u.slice(SITE_URL.length)),
]);

test("every /docs href on a prerendered page names a file the site serves", () => {
  for (const [path, body] of pages) {
    const hrefs = [...body().matchAll(/href="([^"]+)"/g)].map((m) => m[1]!);
    const unserved = hrefs
      .filter((h) => h.startsWith("/docs"))
      .map((h) => h.replace(/#.*$/, ""))
      .filter((h) => !served.has(h));
    expect(unserved, path).toEqual([]);
  }
});

test("the home page links the documentation, Transport and every spec chapter", () => {
  const hrefs = new Set(
    [...landingBody().matchAll(/<a [^>]*href="([^"]+)"/g)].map((m) => m[1]!),
  );
  const chapters = docPageUrls()
    .map((u) => u.slice(SITE_URL.length))
    .filter((p) => /^\/docs\/spec\/\d/.test(p));
  expect(chapters).toHaveLength(7);
  for (const p of ["/docs/", "/docs/transport/", ...chapters])
    expect(hrefs.has(p), p).toBe(true);
});

test("the home page links the registries page", () => {
  const hrefs = [...landingBody().matchAll(/<a [^>]*href="([^"]+)"/g)].map(
    (m) => m[1],
  );
  expect(hrefs).toContain("/registries/");
});

test("the home page links the quickstart", () => {
  const hrefs = [...landingBody().matchAll(/<a [^>]*href="([^"]+)"/g)].map(
    (m) => m[1],
  );
  expect(hrefs).toContain("/docs/quickstart/");
});
