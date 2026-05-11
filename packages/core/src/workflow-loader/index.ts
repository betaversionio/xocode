import path from "node:path";
import fs from "fs-extra";
import { parse as parseYaml } from "yaml";
import type { Workflow, WorkflowTrigger } from "../types.js";
import { resolveEntry } from "../registry-manager/index.js";
import { isGitHubRef, parseGitHubRef, resolveGitHubWorkflow } from "../github-resolver/index.js";
import type { GitHubRef } from "../github-resolver/index.js";
import { resolveLinked } from "../link-manager/index.js";

const WORKFLOW_FILES = ["workflow.yaml", "workflow.yml"];

function parseWorkflow(content: string): Workflow {
  return parseYaml(content) as Workflow;
}

async function loadFromDir(dir: string, trigger?: WorkflowTrigger): Promise<Workflow | null> {
  if (trigger) {
    for (const ext of ["yaml", "yml"]) {
      const file = path.join(dir, "workflows", `${trigger}.${ext}`);
      if (await fs.pathExists(file)) {
        return parseWorkflow(await fs.readFile(file, "utf8"));
      }
    }
  }
  for (const filename of WORKFLOW_FILES) {
    const file = path.join(dir, filename);
    if (await fs.pathExists(file)) {
      return parseWorkflow(await fs.readFile(file, "utf8"));
    }
  }
  return null;
}

function parseGitHubUrl(url: string): { owner: string; repo: string } | null {
  const match = url.match(/^(?:https?:\/\/)?github\.com\/([^/]+)\/([^/\s]+?)(?:\.git)?(?:\/.*)?$/);
  if (!match) return null;
  return { owner: match[1]!, repo: match[2]! };
}

async function fetchFromRegistryEntry(
  url: string,
  subpath: string | undefined,
  trigger: WorkflowTrigger | undefined,
): Promise<{ workflow: Workflow; dir: string } | null> {
  const parsed = parseGitHubUrl(url);
  if (!parsed) return null;

  const ref: GitHubRef = {
    owner: parsed.owner,
    repo: parsed.repo,
    subpath,
    ref: "main",
    isMutable: true,
  };

  const resolved = await resolveGitHubWorkflow(ref, trigger);
  if (!resolved) return null;
  return { workflow: resolved.workflow, dir: resolved.dir };
}

export interface LoadedWorkflow {
  workflow: Workflow;
  dir: string;
}

export async function loadWorkflow(
  name: string,
  cwd: string,
  trigger?: WorkflowTrigger,
  local = false,
): Promise<LoadedWorkflow> {

  // ── @github/ direct reference ─────────────────────────────────────────────
  if (isGitHubRef(name)) {
    const ref = parseGitHubRef(name);
    if (!ref) throw new Error(`Invalid @github reference: "${name}"`);

    const resolved = await resolveGitHubWorkflow(ref, trigger);
    if (resolved) return { workflow: resolved.workflow, dir: resolved.dir };

    throw new Error(
      `Could not load workflow from ${name}.\n` +
        `Tried: https://github.com/${ref.owner}/${ref.repo} (ref: ${ref.ref}${ref.subpath ? `, path: ${ref.subpath}` : ""})\n` +
        (process.env["XO_GITHUB_TOKEN"]
          ? ""
          : `For private repos, set XO_GITHUB_TOKEN=<your-token>`),
    );
  }

  // ── Local path (./relative, /absolute, or --local flag) ───────────────────
  if (local || name.startsWith("./") || name.startsWith("/")) {
    const dir = path.isAbsolute(name) ? name : path.join(cwd, name);
    const workflow = await loadFromDir(dir, trigger);
    if (workflow) return { workflow, dir };
    throw new Error(`No workflow.yaml found at local path: ${dir}`);
  }

  // ── Linked (xo link) — checked before registry so local overrides work ───
  const linkedDir = await resolveLinked(name);
  if (linkedDir) {
    const workflow = await loadFromDir(linkedDir, trigger);
    if (workflow) {
      console.log(`  (linked) ${name} → ${linkedDir}`);
      return { workflow, dir: linkedDir };
    }
    console.warn(`  Warning: "${name}" is linked to ${linkedDir} but no workflow.yaml found there.`);
  }

  // ── Project-local cache (.xo/generators/<name>) ───────────────────────────
  const projectLocalDir = path.join(cwd, ".xo", "generators", name);
  const projectLocal = await loadFromDir(projectLocalDir, trigger);
  if (projectLocal) return { workflow: projectLocal, dir: projectLocalDir };

  // ── Registry lookup ───────────────────────────────────────────────────────
  const entry = await resolveEntry(name);
  if (entry) {
    const fetched = await fetchFromRegistryEntry(entry.url, entry.path, trigger);
    if (fetched) return fetched;
    throw new Error(
      `Workflow "${name}" is registered but could not be fetched.\n` +
        `URL: ${entry.url}${entry.path ? ` (path: ${entry.path})` : ""}`,
    );
  }

  throw new Error(
    `Workflow "${name}" not found.\n\n` +
      `Options:\n` +
      `  Direct GitHub:  xo add @github/<owner>/<repo>\n` +
      `  Register first: xo registry add ${name} --url <github-url>`,
  );
}
