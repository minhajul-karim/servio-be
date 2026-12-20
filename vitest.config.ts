import path from "node:path";
import dotenv from "dotenv";
import { defineConfig } from "vitest/config";

const result = dotenv.config({ path: path.resolve(__dirname, ".env.test"), override: true });

export default defineConfig({
  test: {
    env: result.parsed ?? {},
    fileParallelism: false,
    globalSetup: ["./tests/global-setup.ts"],
    setupFiles: ["./tests/setup.ts"],
    include: ["tests/**/*.test.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "text-summary"],
      include: ["src/**/*.ts"],
      exclude: ["src/generated/**", "src/docs/**", "tests/**", "scripts/**", "**/*.d.ts"],
      thresholds: { lines: 88, statements: 87, functions: 90, branches: 82 },
    },
  },
});
