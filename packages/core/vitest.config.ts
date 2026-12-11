import { defineConfig } from "vitest/config";

// These limits catch a hang, not slow work: at the default 5 seconds a busy
// machine fails tests that take a quarter of a second.
export default defineConfig({
  test: { environment: "node", testTimeout: 60_000, hookTimeout: 60_000 },
});
