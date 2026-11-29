// Adapts the prerendered site to GitHub Pages, where the artifact root is served at /xocode/.
// - React Router writes pages under build/client/<basename>/; move them to the root, next
//   to assets/ (which Vite already writes at the root).
// - 404.html: Pages serves it for unknown paths; the app then shows its not-found page.
// - docs/cli.html next to docs/cli/index.html, so /docs/cli is served directly instead of
//   being redirected to /docs/cli/.
import { copyFileSync, cpSync, existsSync, readdirSync, rmSync, statSync } from "fs";
import path from "path";

const out = path.resolve(import.meta.dirname, "../build/client");
const basename = (process.env.DOCS_BASE ?? "/xocode/").replace(/^\/|\/$/g, "");

if (basename) {
  const nested = path.join(out, basename);
  cpSync(nested, out, { recursive: true });
  rmSync(nested, { recursive: true });
}
// Every path is prerendered and 404.html handles the rest, so the SPA fallback isn't needed.
rmSync(path.join(out, "__spa-fallback.html"), { force: true });

copyFileSync(path.join(out, "404/index.html"), path.join(out, "404.html"));

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (!statSync(full).isDirectory() || name === "assets") continue;
    const index = path.join(full, "index.html");
    if (existsSync(index)) copyFileSync(index, `${full}.html`);
    walk(full);
  }
}
walk(out);
console.log("GitHub Pages site ready in", path.relative(process.cwd(), out));
