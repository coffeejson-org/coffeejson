import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import type { Plugin } from "vite";

/** The notices file the build writes beside the pages. */
export const NOTICES_FILE = "third-party-licenses.md";

const LICENSE_FILE = /^(licen[cs]e|copying)/i;

const packageDirOf = (file: string): string | undefined => {
  for (let dir = dirname(file); dir !== dirname(dir); dir = dirname(dir)) {
    const manifest = join(dir, "package.json");
    if (existsSync(manifest) && JSON.parse(readFileSync(manifest, "utf8")).name)
      return dir;
  }
};

const section = (dir: string): string => {
  const { name, version, license } = JSON.parse(
    readFileSync(join(dir, "package.json"), "utf8"),
  );
  const file = readdirSync(dir).find((f) => LICENSE_FILE.test(f));
  const text = file
    ? `\n${readFileSync(join(dir, file), "utf8").trim()}\n`
    : "";
  return `\n## ${name} - ${version}${license ? ` (${license})` : ""}\n${text}`;
};

/**
 * Appends to the build's license file the packages whose files ship as assets,
 * the fonts above all: the built-in notice lists only modules in a chunk, and a
 * font reaches the bundle through CSS.
 */
export const assetLicenses = (): Plugin => {
  let root = "";
  return {
    name: "coffeejson:asset-licenses",
    apply: "build",
    configResolved(config) {
      root = config.root;
    },
    generateBundle: {
      order: "post",
      handler(_options, bundle) {
        const notices = bundle[NOTICES_FILE];
        if (notices?.type !== "asset")
          throw new Error(`the build wrote no ${NOTICES_FILE}`);
        const dirs = new Set<string>();
        for (const output of Object.values(bundle))
          if (output.type === "asset")
            for (const f of output.originalFileNames) {
              const dir = f.includes("node_modules/")
                ? packageDirOf(resolve(root, f))
                : undefined;
              if (dir) dirs.add(dir);
            }
        notices.source =
          String(notices.source) + [...dirs].sort().map(section).join("");
      },
    },
  };
};
