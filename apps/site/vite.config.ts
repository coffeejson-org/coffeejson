/// <reference types="vitest/config" />
import { existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { elementScript } from "./tools/element-script";
import { prerender } from "./tools/prerender";
import { assetLicenses, NOTICES_FILE } from "./tools/third-party-licenses";

const page = (p: string) => fileURLToPath(new URL(p, import.meta.url));

// The hand-written shells stay listed one by one; the generated corpus pages are
// discovered, because naming them here would be a second list to keep in step
// with the corpus, and the corpus is what changes. `pnpm gen` writes them, which
// `prebuild` and `pretest` both run first.
const corpusPages = Object.fromEntries(
  readdirSync(page("recipes"), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => [`corpus-${d.name}`, page(`recipes/${d.name}/index.html`)]),
);
// The bean pages are discovered the same way and for the same reason.
const beanPages = Object.fromEntries(
  readdirSync(page("beans"), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => [`bean-${d.name}`, page(`beans/${d.name}/index.html`)]),
);

// The doc pages nest (`/docs/spec/03-recipe/`), so they are found by walking.
const docPages = existsSync(page("docs"))
  ? Object.fromEntries(
      readdirSync(page("docs"), { recursive: true, encoding: "utf8" })
        .filter((f) => f === "index.html" || f.endsWith("/index.html"))
        .map((f) => [
          `doc-${f.replace(/\/?index\.html$/, "").replaceAll("/", "-") || "index"}`,
          page(`docs/${f}`),
        ]),
    )
  : {};

export default defineConfig({
  appType: "mpa",
  // These limits catch a hang, not slow work: at the default 5 seconds a busy
  // machine fails tests that take a quarter of a second.
  test: { testTimeout: 60_000, hookTimeout: 60_000 },
  plugins: [prerender(), elementScript(), assetLicenses()],
  build: {
    license: { fileName: NOTICES_FILE },
    rollupOptions: {
      input: {
        index: page("index.html"),
        validator: page("validator/index.html"),
        r: page("r/index.html"),
        recipes: page("recipes/index.html"),
        generate: page("generate/index.html"),
        agents: page("agents/index.html"),
        implementations: page("implementations/index.html"),
        showcase: page("showcase/index.html"),
        registries: page("registries/index.html"),
        gear: page("gear/index.html"),
        varietals: page("varietals/index.html"),
        embed: page("embed/index.html"),
        beans: page("beans/index.html"),
        ...docPages,
        ...corpusPages,
        ...beanPages,
      },
    },
  },
});
