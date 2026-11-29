// ── Workflow schema (workflow.yaml) ──────────────────────────────────────────

export type InputChoice = string | { value: string; label?: string };

export interface InputDef {
  type?: "text" | "select" | "multiselect" | "confirm";
  prompt?: string;
  description?: string;
  required?: boolean;
  default?: string | boolean | string[];
  choices?: InputChoice[];
  pattern?: string; // regex a text answer must match
  min?: number;     // min length of a text answer
  max?: number;     // max length of a text answer
}

export interface DetectRule {
  // One check:
  file?: string; // path relative to the project — checks existence
  pkg?: string;  // package name — looks in package.json (deps, devDeps, peerDeps)
  // Assertion (default: exists: true):
  exists?: boolean;
  equals?: string;
  matches?: string;
  message?: string; // shown when the rule fails
}

export interface Step {
  id?: string;
  name?: string;
  if?: string;                    // JS expression over { inputs, config, steps, env }
  uses?: string;                  // xo/<builtin> | ./local/action | @github/owner/repo/path
  with?: Record<string, unknown>; // Handlebars-rendered before the step runs
  run?: string;                   // shell command (Handlebars-rendered)
  parallel?: boolean;             // run concurrently with adjacent parallel steps
}

export interface Workflow {
  name: string;
  description?: string;
  detects?: DetectRule[];
  requires?: string[];  // workflow names that must already be applied
  conflicts?: string[]; // workflow names that must not be applied
  inputs?: Record<string, InputDef>;
  steps: Step[];
}

// ── Custom action schema (action.yaml) ───────────────────────────────────────

export interface ActionDef {
  name?: string;
  description?: string;
  inputs?: Record<string, InputDef>;
  outputs?: Record<string, string>; // output name → Handlebars expression over the action's scope
  steps?: Step[];                   // composite action
  main?: string;                    // node action: JS file relative to the action dir
}

/** What a node action's default export receives. */
export interface NodeActionContext {
  inputs: Record<string, unknown>;
  cwd: string;
  actionDir: string;
  dryRun: boolean;
  env: Record<string, string | undefined>;
  /** Call before writing a file (relative to cwd) so `xo undo` can restore it. */
  track: (filePath: string) => Promise<void>;
}

// ── Runtime ──────────────────────────────────────────────────────────────────

/** Values available to `{{ }}` and `if:` expressions. */
export interface Scope {
  inputs: Record<string, unknown>;
  config: Record<string, unknown>;
  steps: Record<string, { outputs: Record<string, unknown> }>;
  env: Record<string, string | undefined>;
}

export interface RunOptions {
  dryRun?: boolean;
  fresh?: boolean;                  // re-download GitHub sources even if cached
  inputs?: Record<string, unknown>; // pre-filled answers (-i key=value)
}
