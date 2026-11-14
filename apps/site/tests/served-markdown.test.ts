import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { SERVED_MD, writeServedMarkdown } from "../tools/gen.mjs";

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe("served markdown", () => {
  it("a doc the repository no longer has is gone from public/docs after a build", () => {
    const pub = mkdtempSync(join(tmpdir(), "served-md-"));
    dirs.push(pub);
    mkdirSync(join(pub, "docs", "spec"), { recursive: true });
    writeFileSync(join(pub, "docs", "spec", "99-removed.md"), "# stale\n");
    writeFileSync(join(pub, "docs", "retired-guide.md"), "# stale\n");

    writeServedMarkdown(pub);

    expect(existsSync(join(pub, "docs", "spec", "99-removed.md"))).toBe(false);
    expect(existsSync(join(pub, "docs", "retired-guide.md"))).toBe(false);
    for (const p of SERVED_MD) expect(existsSync(join(pub, p)), p).toBe(true);
  });
});
