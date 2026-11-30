/**
 * Build-time syntax highlighting with Shiki. Only loaders import this, so the highlighter
 * never ships to the browser: pages get pre-coloured HAST.
 *
 * Tokens carry both themes as CSS variables (`--shiki-light` / `--shiki-dark`); index.css
 * picks one based on the `.dark` class. Non-comment bash lines get a `prompt` class, which
 * draws the `$` in CSS so copying a selection never includes it.
 */
import { createHighlighter, type ShikiTransformer } from "shiki";
import type { Element, ElementContent } from "hast";

const LANGS = ["bash", "yaml", "javascript", "typescript", "json", "handlebars", "diff"] as const;
const ALIASES: Record<string, string> = { sh: "bash", shell: "bash", zsh: "bash", yml: "yaml", js: "javascript", ts: "typescript", hbs: "handlebars" };

const highlighter = createHighlighter({ themes: ["github-light", "github-dark"], langs: [...LANGS] });

const prompts: ShikiTransformer = {
  line(node, line) {
    const text = this.source.split("\n")[line - 1] ?? "";
    if (text.trim() && !text.trim().startsWith("#")) this.addClassToHast(node, "prompt");
  },
};

/** Highlighted lines (`<span class="line">…`) for a code block's `<code>`. */
export async function highlight(code: string, lang: string): Promise<ElementContent[]> {
  const h = await highlighter;
  const id = ALIASES[lang] ?? lang;
  const known = (LANGS as readonly string[]).includes(id);
  const root = h.codeToHast(code, {
    lang: known ? id : "text",
    themes: { light: "github-light", dark: "github-dark" },
    defaultColor: false,
    transformers: id === "bash" ? [prompts] : [],
  });
  const pre = root.children[0] as Element;
  const codeEl = pre.children[0] as Element;
  // Lines are display:block in CSS, so drop the "\n" text nodes between them.
  return codeEl.children.filter((c) => c.type === "element");
}

/** Trims the leading/trailing blank lines template literals and fences tend to carry. */
export const trimCode = (code: string) => code.replace(/^\n/, "").replace(/\n\s*$/, "");
