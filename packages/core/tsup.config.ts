import { defineConfig } from "tsup";

export default defineConfig((options) => ({
  entry: ["src/index.ts"],
  format: ["esm", "cjs"],
  dts: true,
  // Don't wipe dist in watch mode — the CLI's watcher bundles from it and would see it missing.
  clean: !options.watch,
  sourcemap: true,
}));
