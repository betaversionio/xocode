/**
 * Build-time docs pipeline. The pages are Markdown files in the repo's root `docs/` folder;
 * this module reads them, parses frontmatter and turns the body into a HAST tree that the
 * doc route renders. It only runs in loaders (at prerender time, or in the dev server), so
 * the Markdown parser never ships to the browser.
 *
 * Markdown conventions (also documented in docs/README.md):
 * - Frontmatter: title, description, icon (a @betaversion/icons-react name), keywords.
 * - `## Heading {#custom-id}` sets an explicit anchor.
 * - ```yaml title="file"``` fenced code, highlighted by Shiki at build time; bash blocks get
 *   `$` prompts, and a fence without a language is plain text.
 * - `> [!NOTE]`, `> [!TIP] Optional title`, `> [!WARNING]` callouts.
 * - `![alt](./images/x.png "caption")` on its own line becomes a framed screenshot (docs/images/).
 * - `[text](./other-page.md#anchor)` links to another page.
 */
import { parse as parseYaml } from "yaml";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeRaw from "rehype-raw";
import rehypeSlug from "rehype-slug";
import { visit, SKIP } from "unist-util-visit";
import type { Root as MdRoot, Text as MdText } from "mdast";
import type { Element, ElementContent, Root as HRoot, RootContent } from "hast";
import meta from "../../../../docs/_meta.json";
import { highlight, trimCode } from "./highlight.server";

// The Markdown sources and the screenshots they reference, imported through Vite so dev
// reloads on edit and the build fingerprints the images.
const sources = import.meta.glob<string>("../../../../docs/*.md", { query: "?raw", import: "default", eager: true });
const images = import.meta.glob<string>("../../../../docs/images/*.{png,jpg,jpeg,gif,svg,webp}", {
  query: "?url",
  import: "default",
  eager: true,
});

export interface PageMeta {
  slug: string;
  title: string;
  description: string;
  icon: string;
  keywords?: string;
  section: string;
}

export interface Heading {
  id: string;
  text: string;
}

const slugOf = (file: string) => file.split("/").pop()!.replace(/\.md$/, "");

function splitFrontmatter(raw: string): { data: Record<string, unknown>; body: string } {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return { data: {}, body: raw };
  return { data: (parseYaml(m[1]) as Record<string, unknown>) ?? {}, body: raw.slice(m[0].length) };
}

const files = new Map(Object.entries(sources).map(([file, raw]) => [slugOf(file), splitFrontmatter(raw)]));

/** Every page in sidebar order, from docs/_meta.json plus each file's frontmatter. */
export const pages: PageMeta[] = meta.sections.flatMap((section) =>
  section.pages.map((slug) => {
    const file = files.get(slug);
    if (!file) throw new Error(`docs/_meta.json lists "${slug}", but docs/${slug}.md doesn't exist`);
    const d = file.data;
    for (const key of ["title", "description", "icon"]) {
      if (typeof d[key] !== "string") throw new Error(`docs/${slug}.md: frontmatter is missing "${key}"`);
    }
    return {
      slug,
      title: d.title as string,
      description: d.description as string,
      icon: d.icon as string,
      keywords: typeof d.keywords === "string" ? d.keywords : undefined,
      section: section.title,
    };
  }),
);

const BASE = import.meta.env.BASE_URL; // "/xocode/" on GitHub Pages

// ── remark (Markdown AST) ───────────────────────────────────────────────

/** `## Title {#id}` → explicit heading id. */
function remarkHeadingIds() {
  return (tree: MdRoot) => {
    visit(tree, "heading", (node) => {
      const last = node.children[node.children.length - 1];
      if (last?.type !== "text") return;
      const m = (last as MdText).value.match(/\s*\{#([\w-]+)\}\s*$/);
      if (!m) return;
      (last as MdText).value = (last as MdText).value.slice(0, m.index);
      node.data = { ...node.data, hProperties: { ...(node.data?.hProperties ?? {}), id: m[1] } };
    });
  };
}

/** Fenced code → <codeblock data-lang data-title>, highlighted by rehypeHighlight and rendered by the Code component. */
function remarkCodeBlocks() {
  return (tree: MdRoot) => {
    visit(tree, "code", (node, index, parent) => {
      if (!parent || index === undefined) return;
      const title = node.meta?.match(/title="([^"]*)"/)?.[1];
      // A custom node type (not "paragraph": tight list items unwrap paragraphs), which
      // mdast-util-to-hast turns into the element named by hName.
      parent.children[index] = {
        type: "codeblock",
        data: {
          hName: "codeblock",
          hProperties: { dataLang: node.lang ?? "text", ...(title ? { dataTitle: title } : {}) },
          hChildren: [{ type: "text", value: node.value }],
        },
      } as unknown as (typeof parent.children)[number];
      return SKIP;
    });
  };
}

/** `> [!TIP] Optional title` → <callout data-type data-title>. */
function remarkCallouts() {
  return (tree: MdRoot) => {
    visit(tree, "blockquote", (node) => {
      const first = node.children[0];
      if (first?.type !== "paragraph") return;
      const text = first.children[0];
      if (text?.type !== "text") return;
      const m = text.value.match(/^\[!(NOTE|TIP|WARNING|IMPORTANT|CAUTION)\][ \t]*([^\n]*)\n?/i);
      if (!m) return;
      const kind = m[1].toLowerCase();
      const type = kind === "tip" ? "tip" : kind === "warning" || kind === "caution" ? "warning" : "note";
      text.value = text.value.slice(m[0].length);
      if (!text.value) first.children.shift();
      if (first.children.length === 0) node.children.shift();
      node.data = {
        ...node.data,
        hName: "callout",
        hProperties: { dataType: type, ...(m[2].trim() ? { dataTitle: m[2].trim() } : {}) },
      };
    });
  };
}

// ── rehype (HTML AST) ───────────────────────────────────────────────────

const el = (tagName: string, className: string, children: ElementContent[] = [], props: Element["properties"] = {}): Element => ({
  type: "element",
  tagName,
  properties: { className: className.split(" "), ...props },
  children,
});

const isBlank = (n: RootContent) => n.type === "text" && !n.value.trim();

function rehypeDocs() {
  return (tree: HRoot) => {
    // Repo-relative screenshot paths → fingerprinted asset URLs (before images get wrapped).
    visit(tree, "element", (node) => {
      if (node.tagName !== "img" || typeof node.properties.src !== "string") return;
      if (/^(https?:)?\/\//.test(node.properties.src)) return;
      const name = node.properties.src.split("/").pop()!;
      const url = Object.entries(images).find(([f]) => f.endsWith(`/${name}`))?.[1];
      if (!url) throw new Error(`Image not found in docs/images/: ${node.properties.src}`);
      node.properties.src = url;
      node.properties.loading = "lazy";
      node.properties.className = ["block", "w-full"];
    });

    visit(tree, "element", (node, index, parent) => {
      // Relative .md links → site routes; external links open in a new tab.
      if (node.tagName === "a" && typeof node.properties.href === "string") {
        const href = node.properties.href;
        const md = href.match(/^(?:\.\/)?([\w-]+)\.md(#.*)?$/);
        if (md) node.properties.href = `/docs/${md[1]}${md[2] ?? ""}`;
        else if (/^https?:/.test(href)) {
          node.properties.target = "_blank";
          node.properties.rel = ["noopener", "noreferrer"];
        }
      }

      if (!parent || index === undefined) return;

      // A paragraph holding only an image → a framed figure with its title as the caption.
      if (node.tagName === "p") {
        const kids = node.children.filter((c) => !isBlank(c));
        const img = kids[0];
        if (kids.length === 1 && img.type === "element" && img.tagName === "img") {
          const caption = typeof img.properties.title === "string" ? img.properties.title : "";
          delete img.properties.title;
          const figure = el("figure", "!mt-6", [
            el("div", "overflow-hidden rounded-xl border border-border shadow-[0_20px_50px_-24px_hsl(var(--primary)/0.35)]", [img]),
            ...(caption
              ? [el("figcaption", "mt-2 text-center text-xs text-muted-foreground", [{ type: "text", value: caption }])]
              : []),
          ]);
          parent.children[index] = figure;
          return SKIP;
        }
      }

      // h2 → anchor link with a hover "#".
      if (node.tagName === "h2" && typeof node.properties.id === "string") {
        node.properties.className = ["group"];
        node.children = [
          el("a", "no-prose", [...node.children, el("span", "ml-2 text-primary opacity-0 transition-opacity group-hover:opacity-100", [{ type: "text", value: "#" }])], {
            href: `#${node.properties.id}`,
          }),
        ];
        return SKIP;
      }

      // Tables scroll sideways on small screens.
      if (node.tagName === "table") {
        parent.children[index] = el("div", "overflow-x-auto rounded-xl border border-border", [node]);
        return SKIP;
      }
    });

    // Positions are only useful for error messages; drop them to keep the .data files small.
    visit(tree, (node) => {
      delete (node as { position?: unknown }).position;
    });
  };
}

/** Highlights each <codeblock>, keeping the raw source in data-code for the copy button. */
function rehypeHighlight() {
  return async (tree: HRoot) => {
    const blocks: Element[] = [];
    visit(tree, "element", (node) => {
      if (node.tagName === "codeblock") blocks.push(node);
    });
    await Promise.all(
      blocks.map(async (node) => {
        const code = trimCode(textOf(node));
        node.properties.dataCode = code;
        node.children = await highlight(code, String(node.properties.dataLang));
      }),
    );
  };
}

const textOf = (node: ElementContent): string =>
  node.type === "text" ? node.value : node.type === "element" ? node.children.map(textOf).join("") : "";

const processor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkHeadingIds)
  .use(remarkCodeBlocks)
  .use(remarkCallouts)
  .use(remarkRehype, { allowDangerousHtml: true })
  .use(rehypeRaw)
  .use(rehypeSlug)
  .use(rehypeDocs)
  .use(rehypeHighlight);

export async function loadPage(slug: string) {
  const index = pages.findIndex((p) => p.slug === slug);
  if (index === -1) return null;
  const tree = (await processor.run(processor.parse(files.get(slug)!.body))) as HRoot;

  const headings: Heading[] = tree.children
    .filter((n): n is Element => n.type === "element" && n.tagName === "h2")
    .map((h) => ({ id: String(h.properties.id), text: textOf(h).replace(/#$/, "").trim() }));

  return {
    page: pages[index],
    prev: pages[index - 1] ?? null,
    next: pages[index + 1] ?? null,
    headings,
    tree,
  };
}

export { BASE };
