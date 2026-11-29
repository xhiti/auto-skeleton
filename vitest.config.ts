import { defineConfig } from "vitest/config";

export default defineConfig({
  esbuild: { jsx: "automatic" },
  test: {
    environment: "jsdom",
    // Lets Testing Library unmount between tests.
    globals: true,
    coverage: { include: ["src/**/*.{ts,tsx}"] },
  },
});
