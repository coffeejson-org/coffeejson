import { expect, test } from "vitest";
import { agentsBody } from "../src/pages/agents";
import { embedBody } from "../src/pages/embed";
import { implementationsBody } from "../src/pages/implementations";
import { landingBody } from "../src/pages/landing";
import { showcaseBody } from "../src/pages/showcase";
import { docPageUrls, SERVED_MD, SITE_URL } from "../tools/gen.mjs";

// The site serves each doc twice under /docs/: as Markdown at its exact path
// (the SERVED_MD set), and as a page at that path without `.md`, the indexes
// at `/docs/` and `/docs/spec/` included. It serves no `.html` copy. A
// prerendered page that links into /docs/ links one of those exactly. The implementations page shipped
// `/docs/integration-guide.html` and `/docs/`, both 404s on the live site, and
// no test read the pages' own hrefs.
const pages: [string, () => string][] = [
  ["/", landingBody],
  ["/implementations/", implementationsBody],
  ["/showcase/", showcaseBody],
  ["/agents/", agentsBody],
  ["/embed/", embedBody],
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
