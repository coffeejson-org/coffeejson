# CoffeeJSON

Canonical home: **coffeejson.org**

Read `CONTRIBUTING.md` first — the ground rules, the bar a new field clears, the
registry rules, and the checks. This file adds only what that one does not say.

## Layout

- `docs/schema/`: Generators validate against **authoring**.
- Before you edit `plugins/`, read `plugins/AGENTS.md`.

## Toolchain

pnpm switches itself to the version `packageManager` in `package.json` pins.

`RELEASING.md` says how to release the packages and the format: versions,
changelogs, publish order and tags.

## Generated files — derived, not written

**The authoring schema is derived from the runtime one.** Edit
`docs/schema/coffeejson-1.0.schema.json`, then run
`node tools/gen-authoring-schema.mjs`. Both are committed, and `pnpm test` fails
on drift between them.

`pnpm --filter coffeejson-site gen` writes these ignored paths:
`apps/site/public/{sitemap.xml,llms.txt,llms-full.txt,agents.md,docs/,recipes/,registries/,schema/,spec/,demo/}`,
`apps/site/{recipes,beans}/*/`, `apps/site/docs/`, `apps/site/src/generated/`,
`packages/core/schema/`, and `packages/core/registries/`. The next build discards
an edit to one of them.

**A new document under `docs/` is unserved until it is registered** in
`apps/site/tools/gen.mjs` (`SPEC_DOCS` / `GUIDE_DOCS`). Pages publishes
`apps/site/dist`, not the repository's `docs/`. Registered, it is served twice:
as markdown at its own path, and as a page at that path without `.md`.

The site's tests read the packages' `dist`: build `@coffeejson/core` and `@coffeejson/react` before you run them.

## Adding a site page

Four places, or it does not build: the shell at `apps/site/<name>/index.html`,
the body at `apps/site/src/pages/<name>.ts`, an entry in `tools/prerender.ts`,
and an input in `vite.config.ts`. Add the path to `INDEXABLE_PATHS` in
`tools/gen.mjs` as well. Also add the page's source files to `PAGE_SOURCES`.

Three more lists are hardcoded, and a page missing from them ships with **no
test failing** — so add the page to all three: `PAGES` in
`tests/seo-furniture.test.ts` (canonical, Open Graph, title and description),
`entryPages()` in `tests/analytics.test.ts` (the footer's privacy sentence), and
`documents` in `tests/served-links.test.ts` if the page also emits markdown.

A module `tools/gen.mjs` imports is `.mjs` with a `.d.mts` beside it, because it
runs in plain Node rather than through vite.
