import path from "node:path";
import { randomUUID } from "node:crypto";
import fs from "fs-extra";
import { parse as parseYaml } from "yaml";
import type { RunOptions, Scope, Workflow } from "./types.js";
import { loadWorkflow, resolveSource } from "./loader.js";
import { failedDetects } from "./detect.js";
import { collectInputs } from "./inputs.js";
import { appliedWorkflows, recordOperation, type Operation } from "./state.js";
import { Workspace } from "./workspace.js";
import { runSteps } from "./steps.js";

const CONFIG_FILES = ["xo.config.yaml", "xo.config.yml", "xo.config.json"];

/** Optional per-project values, exposed as `config.*`. Read-only — xo never writes it. */
export async function readProjectConfig(cwd: string): Promise<Record<string, unknown>> {
  for (const name of CONFIG_FILES) {
    const file = path.join(cwd, name);
    if (await fs.pathExists(file)) {
      const text = await fs.readFile(file, "utf8");
      return ((name.endsWith(".json") ? JSON.parse(text) : parseYaml(text)) ?? {}) as Record<string, unknown>;
    }
  }
  return {};
}

/** Thrown when a step fails. `operation` is set when files were already changed (so `xo undo` can revert them). */
export class WorkflowError extends Error {
  constructor(message: string, readonly operation?: Operation) {
    super(message);
  }
}

export interface RunResult {
  workflow: Workflow;
  dir: string;
  inputs: Record<string, unknown>;
  operation?: Operation; // undefined in dry run
}

/**
 * Run a workflow against the project at `cwd`.
 * `source` is an @github ref, a path (relative to process.cwd()), or a linked name.
 */
export async function runWorkflow(source: string, cwd: string, opts: RunOptions = {}): Promise<RunResult> {
  const { dryRun = false, fresh = false } = opts;
  cwd = path.resolve(cwd);

  const dir = await resolveSource(source, process.cwd(), fresh);
  const workflow = await loadWorkflow(dir);

  // ── Checks ──
  if (workflow.detects?.length) {
    const failed = await failedDetects(workflow.detects, cwd);
    if (failed.length) {
      throw new Error(
        `"${workflow.name}" doesn't apply to this project. Failed checks:\n` +
          failed.map(({ message, ...rule }) => `  - ${message ?? JSON.stringify(rule)}`).join("\n"),
      );
    }
  }
  const applied = await appliedWorkflows(cwd);
  const missing = (workflow.requires ?? []).filter((r) => !applied.includes(r));
  if (missing.length) throw new Error(`"${workflow.name}" requires ${missing.map((m) => `"${m}"`).join(", ")} to be applied first`);
  const conflicting = (workflow.conflicts ?? []).filter((c) => applied.includes(c));
  if (conflicting.length) throw new Error(`"${workflow.name}" conflicts with already applied ${conflicting.map((c) => `"${c}"`).join(", ")}`);

  // ── Inputs ──
  const declared = workflow.inputs ?? {};
  const unknown = Object.keys(opts.inputs ?? {}).filter((k) => !(k in declared));
  if (unknown.length) {
    throw new Error(`Unknown input(s): ${unknown.join(", ")}. This workflow takes: ${Object.keys(declared).join(", ") || "none"}`);
  }
  const inputs = await collectInputs(declared, opts.inputs);

  // ── Run ──
  if (!dryRun) await fs.ensureDir(cwd);
  const scope: Scope = { inputs, config: await readProjectConfig(cwd), steps: {}, env: process.env };
  const ws = new Workspace(cwd, randomUUID(), dryRun);

  let error: Error | undefined;
  try {
    await runSteps(workflow.steps, { scope, ws, dir, fresh });
  } catch (err) {
    error = err as Error;
  }

  if (dryRun) {
    if (error) throw new WorkflowError(error.message);
    return { workflow, dir, inputs };
  }

  // Record successes always (requires/conflicts/history need them) and failures that touched files (for undo).
  const files = ws.changedFiles();
  const operation: Operation | undefined =
    !error || files.length
      ? { id: ws.opId, name: workflow.name, source, timestamp: new Date().toISOString(), status: error ? "failed" : "ok", files }
      : undefined;
  if (operation) await recordOperation(cwd, operation);

  if (error) throw new WorkflowError(error.message, operation);
  return { workflow, dir, inputs, operation };
}
