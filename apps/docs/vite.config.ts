import path from "path";
import { createRequire } from "module";
import { defineConfig } from "vite";
import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";

const require = createRequire(import.meta.url);
// The version shown on the site is the CLI's (@betaversion/xo).
const version = require("../../packages/cli/package.json").version as string;

export default defineConfig({
  // Must match `basename` in react-router.config.ts.
  base: process.env.DOCS_BASE ?? "/xocode/",
  plugins: [tailwindcss(), reactRouter()],
  define: {
    __APP_VERSION__: JSON.stringify(version),
  },
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "./src") },
  },
  server: {
    port: 5181,
    // The Markdown pages (docs/) live at the repo root.
    fs: { allow: [path.resolve(import.meta.dirname, "../..")] },
  },
});
