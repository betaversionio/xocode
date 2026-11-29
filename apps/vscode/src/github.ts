/**
 * The xo source for a GitHub URL: @github/owner/repo[/path][#branch].
 * Handles https://github.com/o/r, .git suffixes, and .../tree/<branch>/<path>.
 * Keep in sync with githubSource() in apps/web/src/lib/api.ts.
 */
export function githubSource(githubUrl: string): string | null {
  try {
    const [owner, rawRepo, kind, branch, ...rest] = new URL(githubUrl).pathname.split("/").filter(Boolean);
    if (!owner || !rawRepo) return null;
    const repo = rawRepo.replace(/\.git$/, "");
    const hasTree = (kind === "tree" || kind === "blob") && !!branch;
    const sub = hasTree && rest.length ? `/${rest.join("/")}` : "";
    const ref = hasTree && branch !== "main" ? `#${branch}` : "";
    return `@github/${owner}/${repo}${sub}${ref}`;
  } catch {
    return null;
  }
}
