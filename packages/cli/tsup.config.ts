import { defineConfig } from "tsup";
import pkg from "./package.json";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["cjs"],
  dts: false,
  clean: true,
  sourcemap: false,
  minify: true,
  // Bundle @xo/core (workspace package) and all other deps into a single file
  // ts-morph is kept external — it bundles the TypeScript compiler (~12 MB)
  noExternal: [/^@xo\//, "commander", "chalk", "fs-extra", "yaml", "prompts", "handlebars"],
  loader: { ".md": "text" }, // bundles skills/xo/*.md for `xo skill`
  define: {
    __PKG_VERSION__: JSON.stringify(pkg.version),
  },
  banner: {
    js: "#!/usr/bin/env node",
  },
});
