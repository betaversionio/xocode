import path from "node:path";
import os from "node:os";
import { Readable } from "node:stream";
import fs from "fs-extra";
import { parse as parseYaml } from "yaml";
import tar from "tar";
import type { Workflow, WorkflowTrigger } from "../types.js";

const CACHE_DIR = path.join(os.homedir(), ".xo", "cache", "github");

export interface GitHubRef {
  owner: string;
  repo: string;
  subpath?: string;
  ref: string;           // branch, tag, or commit — defaults to "main"
  isMutable: boolean;    // true for branches (re-download each run), false for tags/commits
}

/**
 * Parses the @github/ direct-reference syntax.
 *
 * Supported forms:
 *   @github/owner/repo
 *   @github/owner/repo/subpath
 *   @github/owner/repo@tag
 *   @github/owner/repo#branch
 *   @github/owner/repo/subpath@tag
 *   @github/owner/repo/subpath#branch
 */
export function parseGitHubRef(name: string): GitHubRef | null {
  if (!name.startsWith("@github/")) return null;

  let rest = name.slice("@github/".length);
  let ref = "main";
  let isMutable = true;

  // Extract #branch (git-style — must check before @ to avoid false splits)
  const hashIdx = rest.indexOf("#");
  if (hashIdx !== -1) {
    ref = rest.slice(hashIdx + 1).trim();
    rest = rest.slice(0, hashIdx);
    isMutable = true;
  } else {
    // Extract @tag — use lastIndexOf so subpaths with no @ are handled cleanly
    const atIdx = rest.lastIndexOf("@");
    if (atIdx !== -1) {
      ref = rest.slice(atIdx + 1).trim();
      rest = rest.slice(0, atIdx);
      isMutable = false; // tags are immutable — cache forever
    }
  }

  const parts = rest.split("/").filter(Boolean);
  if (parts.length < 2) return null;

  const owner = parts[0]!;
  const repo = parts[1]!;
  const subpath = parts.slice(2).join("/") || undefined;

  return { owner, repo, subpath, ref, isMutable };
}

export function formatGitHubRef(ref: GitHubRef): string {
  const sub = ref.subpath ? `/${ref.subpath}` : "";
  const ver = ref.ref !== "main" ? (ref.isMutable ? `#${ref.ref}` : `@${ref.ref}`) : "";
  return `@github/${ref.owner}/${ref.repo}${sub}${ver}`;
}

export function isGitHubRef(name: string): boolean {
  return name.startsWith("@github/");
}

// Root directory where the full repo tarball is extracted.
function repoCacheDir(ref: GitHubRef): string {
  const refSlug = ref.ref.replace(/[^a-zA-Z0-9._-]/g, "_");
  return path.join(CACHE_DIR, ref.owner, ref.repo, refSlug);
}

// The generator dir is the repo root (or a subpath within it).
function generatorCacheDir(ref: GitHubRef): string {
  const base = repoCacheDir(ref);
  return ref.subpath ? path.join(base, ...ref.subpath.split("/")) : base;
}

function authHeaders(): Record<string, string> {
  const token = process.env["XO_GITHUB_TOKEN"];
  return token
    ? { Authorization: `token ${token}`, Accept: "application/vnd.github+json" }
    : { Accept: "application/vnd.github+json" };
}

async function downloadTarball(ref: GitHubRef): Promise<void> {
  const url = `https://api.github.com/repos/${ref.owner}/${ref.repo}/tarball/${encodeURIComponent(ref.ref)}`;
  const destDir = repoCacheDir(ref);

  console.log(`  ↓ ${ref.owner}/${ref.repo}@${ref.ref}`);

  const res = await fetch(url, { headers: authHeaders(), redirect: "follow" });
  if (!res.ok) {
    const hint = res.status === 401 || res.status === 403
      ? "\nSet XO_GITHUB_TOKEN for private repos or to avoid rate limits."
      : "";
    throw new Error(`Failed to download ${ref.owner}/${ref.repo}@${ref.ref}: HTTP ${res.status}${hint}`);
  }

  await fs.emptyDir(destDir);

  // Convert WHATWG ReadableStream → Node.js Readable → pipe into tar extractor
  const nodeStream = Readable.fromWeb(res.body as Parameters<typeof Readable.fromWeb>[0]);
  await new Promise<void>((resolve, reject) => {
    const extract = tar.x({ cwd: destDir, strip: 1, gzip: true } as Parameters<typeof tar.x>[0]);
    extract.on("finish", resolve);
    extract.on("error", reject);
    nodeStream.on("error", reject);
    nodeStream.pipe(extract as NodeJS.WritableStream);
  });

  // Write a marker so immutable refs skip re-downloading
  await fs.writeFile(path.join(destDir, ".xo-extracted"), ref.ref);
}

function parseWorkflow(content: string): Workflow {
  return parseYaml(content) as Workflow;
}

async function loadWorkflowFromDir(dir: string, trigger?: WorkflowTrigger): Promise<Workflow | null> {
  if (trigger) {
    for (const ext of ["yaml", "yml"]) {
      const file = path.join(dir, "workflows", `${trigger}.${ext}`);
      if (await fs.pathExists(file)) {
        return parseWorkflow(await fs.readFile(file, "utf8"));
      }
    }
  }
  for (const ext of ["yaml", "yml"]) {
    const file = path.join(dir, `workflow.${ext}`);
    if (await fs.pathExists(file)) {
      return parseWorkflow(await fs.readFile(file, "utf8"));
    }
  }
  return null;
}

export interface ResolvedWorkflow {
  workflow: Workflow;
  dir: string;
  ref: GitHubRef;
}

export async function resolveGitHubWorkflow(
  ref: GitHubRef,
  trigger?: WorkflowTrigger,
): Promise<ResolvedWorkflow | null> {
  const repoDir = repoCacheDir(ref);
  const dir = generatorCacheDir(ref);
  const marker = path.join(repoDir, ".xo-extracted");

  // Immutable refs (tags/commits): skip download if already extracted
  if (!ref.isMutable && (await fs.pathExists(marker))) {
    const workflow = await loadWorkflowFromDir(dir, trigger);
    if (workflow) return { workflow, dir, ref };
  }

  // Download the full repo tarball (mutable refs always re-download)
  await downloadTarball(ref);

  const workflow = await loadWorkflowFromDir(dir, trigger);
  if (!workflow) {
    const subInfo = ref.subpath ? ` (subpath: ${ref.subpath})` : "";
    throw new Error(
      `No workflow.yaml found in ${ref.owner}/${ref.repo}${subInfo} at ref "${ref.ref}".\n` +
        `Make sure the repo has a workflow.yaml or workflows/${trigger ?? "<trigger>"}.yaml.`,
    );
  }

  return { workflow, dir, ref };
}
