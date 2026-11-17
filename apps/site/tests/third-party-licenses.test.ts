import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build, type Plugin } from "vite";
import { afterAll, beforeAll, expect, test } from "vitest";
import { NOTICES_FILE } from "../tools/third-party-licenses";

const site = fileURLToPath(new URL("..", import.meta.url));
const outDir = mkdtempSync(join(tmpdir(), "coffeejson-site-"));

const packageDirOf = (file: string): string => {
  for (let dir = dirname(file); dir !== dirname(dir); dir = dirname(dir)) {
    const manifest = join(dir, "package.json");
    if (existsSync(manifest) && JSON.parse(readFileSync(manifest, "utf8")).name)
      return dir;
  }
  throw new Error(`no package.json above ${file}`);
};

const shipped = new Set<string>();
const collect: Plugin = {
  name: "test:collect-shipped-packages",
  generateBundle(_options, bundle) {
    for (const output of Object.values(bundle)) {
      const sources =
        output.type === "chunk"
          ? output.moduleIds
          : output.originalFileNames.map((f) => resolve(site, f));
      for (const source of sources)
        if (source.includes("/node_modules/"))
          shipped.add(packageDirOf(source));
    }
  },
};

beforeAll(async () => {
  await build({
    root: site,
    configFile: join(site, "vite.config.ts"),
    logLevel: "silent",
    build: { outDir, emptyOutDir: true },
    plugins: [collect],
  });
}, 120_000);

afterAll(() => rmSync(outDir, { recursive: true, force: true }));

test("the build serves a notices file at a path Pages publishes", () => {
  expect(NOTICES_FILE).not.toMatch(/(^|\/)\./);
  expect(existsSync(join(outDir, NOTICES_FILE))).toBe(true);
});

// MIT, BSD and the OFL all bind a copy to carry the license text. The fonts
// arrive through CSS as assets, not modules, so they are counted here too.
test("every package whose code or files ship carries its license text", () => {
  const notices = readFileSync(join(outDir, NOTICES_FILE), "utf8");
  const names = [...shipped].map(
    (dir) => JSON.parse(readFileSync(join(dir, "package.json"), "utf8")).name,
  );
  expect(names).toEqual(
    expect.arrayContaining(["react", "@fontsource/commit-mono"]),
  );
  for (const dir of shipped) {
    const file = readdirSync(dir).find((f) => /^(licen[cs]e|copying)/i.test(f));
    expect(file, `${dir} has no license file`).toBeDefined();
    const text = readFileSync(join(dir, file as string), "utf8").trim();
    expect(notices.includes(text), `${dir} license text is missing`).toBe(true);
  }
});
