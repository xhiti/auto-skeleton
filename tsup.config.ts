import { defineConfig } from "tsup";

export default defineConfig([
  {
    entry: ["src/index.ts"],
    format: ["cjs", "esm"],
    dts: true,
    splitting: false,
    sourcemap: true,
    clean: true,
    minify: true,
    // No rollup treeshake pass: it strips the "use client" banner below.
    external: ["react", "react-dom"],
    // Bundling drops per-file directives, so add it to the output. Without it,
    // importing the package from a Next.js Server Component fails.
    banner: { js: '"use client";' },
    esbuildOptions(options) {
      options.jsx = "automatic";
    },
  },
  // Optional stylesheet for transform mode (Tailwind-free classes and keyframes)
  {
    entry: ["src/styles.css"],
    outDir: "dist",
  },
]);
