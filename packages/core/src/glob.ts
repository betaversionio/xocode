import path from "node:path";
import fs from "fs-extra";

export function isGlob(s: string): boolean {
  return /[*?]/.test(s);
}

/** `*` = within a segment, `**` = any depth, `?` = one char. */
function toRegex(pattern: string): RegExp {
  let re = "";
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i]!;
    if (ch === "*" && pattern[i + 1] === "*") {
      re += "(?:.*/)?";
      i++;
      if (pattern[i + 1] === "/") i++;
      else re += ".*";
    } else if (ch === "*") re += "[^/]*";
    else if (ch === "?") re += "[^/]";
    else re += ch.replace(/[.+^${}()|[\]\\]/g, "\\$&");
  }
  return new RegExp(`^${re}$`);
}

/** The static directory before the first glob char: "lib/theme/**\/*.dart" → "lib/theme". */
function baseOf(pattern: string): string {
  const idx = pattern.search(/[*?]/);
  const before = pattern.slice(0, idx);
  const slash = before.lastIndexOf("/");
  return slash === -1 ? "" : before.slice(0, slash);
}

async function walk(dir: string, rel = ""): Promise<string[]> {
  if (!(await fs.pathExists(dir))) return [];
  const out: string[] = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const r = rel ? `${rel}/${entry.name}` : entry.name;
    if (entry.isDirectory()) out.push(...(await walk(path.join(dir, entry.name), r)));
    else out.push(r);
  }
  return out;
}

/** All files under `root` (recursively) as paths relative to `root`. */
export function listFiles(root: string): Promise<string[]> {
  return walk(root);
}

/**
 * Expand a glob relative to `root`.
 * Returns each match with its path relative to the glob's base dir, so
 * `from: lib/theme/**\/*.dart  to: src/theme/` keeps the tree under the base.
 */
export async function expandGlob(
  root: string,
  pattern: string,
): Promise<Array<{ abs: string; rel: string }>> {
  const base = baseOf(pattern);
  const regex = toRegex(pattern);
  const files = await walk(path.join(root, base));
  return files
    .filter((f) => regex.test(base ? `${base}/${f}` : f))
    .map((f) => ({ abs: path.join(root, base, f), rel: f }));
}
