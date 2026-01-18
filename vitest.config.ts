import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary", "lcov"],
      exclude: [
        "node_modules/",
        "dist/",
        "__tests__/",
        "**/*.test.ts",
        "rollup.config.ts",
        "vitest.config.ts",
      ],
    },
    include: ["__tests__/**/*.test.ts"],
  },
});
