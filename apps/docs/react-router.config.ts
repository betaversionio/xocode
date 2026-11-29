import type { Config } from "@react-router/dev/config";
import meta from "../../docs/_meta.json" with { type: "json" };

const slugs = meta.sections.flatMap((s) => s.pages);

export default {
  appDirectory: "src",
  // Project page: https://betaversionio.github.io/xocode/  (override with DOCS_BASE=/)
  basename: process.env.DOCS_BASE ?? "/xocode/",
  // A static site: every page is rendered to its own HTML file at build time.
  ssr: false,
  prerender: ["/", "/docs", ...slugs.map((s) => `/docs/${s}`), "/404"],
} satisfies Config;
