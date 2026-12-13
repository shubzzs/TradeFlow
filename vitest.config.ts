import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    setupFiles: ["./vitest.setup.ts"],
    include: ["test/**/*.test.ts"],
    exclude: ["dist/**", "node_modules/**"]
  }
});
