import path from "node:path";
import fs from "fs-extra";
import { parse as parseYaml } from "yaml";
import type { ActionDef, Step, Workflow } from "./types.js";
import { fetchGitHub, isGitHubRef, parseGitHubRef } from "./github.js";
import { resolveLink } from "./links.js";

export const WORKFLOW_FILES = ["workflow.yaml", "workflow.yml"];
const ACTION_FILES = ["action.yaml", "action.yml"];

export function isPathSource(source: string): boolean {
  return source === "." || source.startsWith("./") || source.startsWith("../") || path.isAbsolute(source);
}

/**
 * Turn a source into a local directory.
 *   @github/owner/repo[/path][@tag|#branch]  → downloaded to ~/.xo/cache
 *   ./dir, ../dir, /abs/dir                  → used as-is (relative to `base`)
 *   name                                     → looked up in links (xo link)
 */
export async function resolveSource(source: string, base: string, fresh = false): Promise<string> {
  if (isGitHubRef(source)) {
    const ref = parseGitHubRef(source);
    if (!ref) throw new Error(`Invalid GitHub source "${source}". Expected @github/owner/repo[/path][@tag|#branch]`);
    return fetchGitHub(ref, fresh);
  }
  if (isPathSource(source)) return path.resolve(base, source);

  const linked = await resolveLink(source);
  if (linked) return resolveSource(linked, base, fresh);

  throw new Error(
    `Unknown source "${source}".\n` +
      `  GitHub:  xo @github/<owner>/<repo>[/path]\n` +
      `  Local:   xo ./path/to/generator\n` +
      `  Name it: xo link <source> --as ${source}`,
  );
}

async function firstExisting(dir: string, names: string[]): Promise<string | null> {
  for (const n of names) {
    const p = path.join(dir, n);
    if (await fs.pathExists(p)) return p;
  }
  return null;
}

async function readYaml(file: string): Promise<Record<string, unknown>> {
  let parsed: unknown;
  try {
    parsed = parseYaml(await fs.readFile(file, "utf8"));
  } catch (err) {
    const msg = (err as Error).message;
    const hint = msg.includes("reserved") ? `\n  Values starting with @ must be quoted: uses: "@github/..."` : "";
    throw new Error(`${file}: invalid YAML — ${msg}${hint}`);
  }
  if (!parsed || typeof parsed !== "object") throw new Error(`${file} is empty or not a YAML mapping`);
  return parsed as Record<string, unknown>;
}

function checkSteps(steps: unknown, where: string): Step[] {
  if (!Array.isArray(steps)) throw new Error(`${where}: "steps" must be a list`);
  steps.forEach((s: Step, i) => {
    const label = `${where}: step ${i + 1}${s?.id ? ` (${s.id})` : ""}`;
    if (!s || typeof s !== "object") throw new Error(`${label} is not a mapping`);
    if (!s.uses === !s.run) throw new Error(`${label} needs exactly one of "uses" or "run"`);
  });
  return steps as Step[];
}

export async function loadWorkflow(dir: string): Promise<Workflow> {
  const file = await firstExisting(dir, WORKFLOW_FILES);
  if (!file) throw new Error(`No workflow.yaml in ${dir}`);
  const raw = await readYaml(file);

  if ("jobs" in raw) throw new Error(`${file}: "jobs" was removed — put a flat "steps:" list at the top level`);
  if ("on" in raw) throw new Error(`${file}: "on" was removed — delete it, every workflow runs with \`xo <source>\``);

  return {
    ...(raw as unknown as Workflow),
    name: typeof raw["name"] === "string" ? raw["name"] : path.basename(dir),
    steps: checkSteps(raw["steps"], file),
  };
}

export interface LoadedAction {
  def: ActionDef;
  dir: string;
  kind: "composite" | "node";
  main?: string;
}

/** Load a custom action from a directory, an action.yaml file, or a .js/.mjs/.cjs file. */
export async function loadAction(target: string): Promise<LoadedAction> {
  if (/\.(c|m)?js$/.test(target)) {
    if (!(await fs.pathExists(target))) throw new Error(`Action not found: ${target}`);
    return { def: {}, dir: path.dirname(target), kind: "node", main: target };
  }

  const file = /\.ya?ml$/.test(target) ? target : await firstExisting(target, ACTION_FILES);
  if (!file || !(await fs.pathExists(file))) throw new Error(`Action not found: ${target} (expected action.yaml)`);

  const def = (await readYaml(file)) as ActionDef;
  const dir = path.dirname(file);
  if ("runs" in def) throw new Error(`${file}: "runs" was removed — use top-level "steps:" or "main:"`);
  if (def.main) return { def, dir, kind: "node", main: path.resolve(dir, def.main) };
  return { def: { ...def, steps: checkSteps(def.steps ?? [], file) }, dir, kind: "composite" };
}
