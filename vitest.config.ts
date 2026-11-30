import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    // One temporary folder per run, removed at the end (test/global-setup.ts).
    globalSetup: ["test/global-setup.ts"],
  },
});
