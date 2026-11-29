import path from "node:path";
import os from "node:os";
import { Readable } from "node:stream";
import fs from "fs-extra";
import tar from "tar";

export const GITHUB_CACHE_DIR = path.join(os.homedir(), ".xo", "cache", "github");
const MARKER = ".xo-extracted";

export interface GitHubRef {
  owner: string;
  repo: string;
  subpath?: string;
  ref: string;      // branch, tag or commit; default "main"
  pinned: boolean;  // true for @tag/@sha — cached forever; false for branches
}

/**
 *   @github/owner/repo
 *   @github/owner/repo/sub/path
 *   @github/owner/repo/sub/path@v1.2.0   (pinned: tag or commit)
 *   @github/owner/repo/sub/path#dev      (branch)
 */
export function parseGitHubRef(source: string): GitHubRef | null {
  if (!source.startsWith("@github/")) return null;
  let rest = source.slice("@github/".length);
  let ref = "main";
  let pinned = false;

  const hash = rest.indexOf("#");
  const at = rest.lastIndexOf("@");
  if (hash !== -1) {
    ref = rest.slice(hash + 1);
    rest = rest.slice(0, hash);
  } else if (at !== -1) {
    ref = rest.slice(at + 1);
    rest = rest.slice(0, at);
    pinned = true;
  }

  const [owner, repo, ...sub] = rest.split("/").filter(Boolean);
  if (!owner || !repo || !ref) return null;
  return { owner, repo, subpath: sub.join("/") || undefined, ref, pinned };
}

export function isGitHubRef(source: string): boolean {
  return source.startsWith("@github/");
}

function repoDir(ref: GitHubRef): string {
  return path.join(GITHUB_CACHE_DIR, ref.owner, ref.repo, ref.ref.replace(/[^\w.-]/g, "_"));
}

// Branch refs are downloaded at most once per process, so a workflow and the
// actions it pulls from the same repo share one download.
const fetchedThisRun = new Set<string>();

async function download(ref: GitHubRef, dest: string): Promise<void> {
  const url = `https://api.github.com/repos/${ref.owner}/${ref.repo}/tarball/${encodeURIComponent(ref.ref)}`;
  const token = process.env["XO_GITHUB_TOKEN"];
  const headers: Record<string, string> = { Accept: "application/vnd.github+json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  console.log(`  ↓ ${ref.owner}/${ref.repo}@${ref.ref}`);
  const res = await fetch(url, { headers, redirect: "follow" });
  if (!res.ok || !res.body) {
    const hint =
      res.status === 404 || res.status === 401 || res.status === 403
        ? token
          ? "\n  Check the repo/ref exist and your token can read it."
          : "\n  Private repo or rate-limited? Run: xo config set githubToken <token>"
        : "";
    throw new Error(`Failed to download ${ref.owner}/${ref.repo}@${ref.ref}: HTTP ${res.status}${hint}`);
  }

  // Extract into a temp dir, then swap, so a failed download never leaves a half-written cache.
  const tmp = `${dest}.tmp-${process.pid}`;
  await fs.emptyDir(tmp);
  try {
    await new Promise<void>((resolve, reject) => {
      const extract = tar.x({ cwd: tmp, strip: 1 });
      extract.on("finish", resolve);
      extract.on("error", reject);
      const body = Readable.fromWeb(res.body as Parameters<typeof Readable.fromWeb>[0]);
      body.on("error", reject);
      body.pipe(extract as unknown as NodeJS.WritableStream);
    });
    await fs.writeFile(path.join(tmp, MARKER), ref.ref);
    await fs.remove(dest);
    await fs.move(tmp, dest);
  } catch (err) {
    await fs.remove(tmp);
    throw err;
  }
}

/**
 * Make sure the repo is in the local cache and return the directory for `ref.subpath`.
 * Pinned refs are reused from cache; branches are re-downloaded once per run (or always with `fresh`).
 */
export async function fetchGitHub(ref: GitHubRef, fresh = false): Promise<string> {
  const dir = repoDir(ref);
  const cached = await fs.pathExists(path.join(dir, MARKER));
  const reuse = cached && !fresh && (ref.pinned || fetchedThisRun.has(dir));
  if (!reuse) {
    await download(ref, dir);
    fetchedThisRun.add(dir);
  }
  return ref.subpath ? path.join(dir, ...ref.subpath.split("/")) : dir;
}
