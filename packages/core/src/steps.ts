import { pathToFileURL } from "node:url";
import type { NodeActionContext, Scope, Step } from "./types.js";
import type { Workspace } from "./workspace.js";
import { render, renderDeep } from "./template.js";
import { evaluate } from "./expression.js";
import { collectInputs } from "./inputs.js";
import { loadAction, resolveSource, type LoadedAction } from "./loader.js";
import { builtins } from "./builtins.js";

export type Outputs = Record<string, unknown>;

export interface StepContext {
  scope: Scope;
  ws: Workspace;
  dir: string;    // generator or action dir — `from:` paths and `./` actions resolve against it
  fresh: boolean; // re-download GitHub actions
}

/** Run steps in order. Consecutive `parallel: true` steps run concurrently. */
export async function runSteps(steps: Step[], ctx: StepContext): Promise<void> {
  for (let i = 0; i < steps.length; ) {
    const batch = [steps[i]!];
    if (batch[0]!.parallel) while (steps[i + batch.length]?.parallel) batch.push(steps[i + batch.length]!);
    i += batch.length;

    const results = await Promise.all(batch.map((s) => runStep(s, ctx)));
    batch.forEach((s, j) => {
      if (s.id) ctx.scope.steps[s.id] = { outputs: results[j]! };
    });
  }
}

function label(step: Step): string {
  return step.name ?? step.uses ?? `run: ${step.run}`;
}

async function runStep(step: Step, ctx: StepContext): Promise<Outputs> {
  if (step.if !== undefined && !evaluate(step.if, ctx.scope)) {
    console.log(`  - ${label(step)}  (skipped)`);
    return {};
  }
  console.log(`  ▸ ${label(step)}`);

  try {
    if (step.run !== undefined) {
      ctx.ws.exec(render(step.run, ctx.scope));
      return {};
    }

    const uses = step.uses!;
    const args = renderDeep(step.with ?? {}, ctx.scope);

    if (uses.startsWith("xo/")) {
      const builtin = builtins[uses];
      if (!builtin) {
        throw new Error(`Unknown built-in "${uses}". Available: ${Object.keys(builtins).join(", ")}`);
      }
      return (await builtin(args, ctx)) ?? {};
    }

    const action = await loadAction(await resolveSource(uses, ctx.dir, ctx.fresh));
    return await runCustomAction(action, args, ctx);
  } catch (err) {
    const msg = (err as Error).message;
    throw new Error(msg.startsWith("[") ? msg : `[${step.id ?? label(step)}] ${msg}`);
  }
}

async function runCustomAction(action: LoadedAction, args: Outputs, ctx: StepContext): Promise<Outputs> {
  const inputs = await collectInputs(action.def.inputs ?? {}, args);
  // Pass through `with:` keys the action didn't declare (handy for small JS actions).
  for (const [k, v] of Object.entries(args)) if (!(k in inputs)) inputs[k] = v;

  if (action.kind === "node") {
    if (ctx.ws.dryRun) {
      console.log(`      (dry run) skipped node action ${action.main}`);
      return {};
    }
    const mod = await import(pathToFileURL(action.main!).href);
    // ESM default, CJS module.exports, or transpiled `exports.default`
    const fn = [mod.default?.default, mod.default, mod.run].find((f) => typeof f === "function");
    if (typeof fn !== "function") throw new Error(`${action.main} must export a default function`);
    const nodeCtx: NodeActionContext = {
      inputs,
      cwd: ctx.ws.cwd,
      actionDir: action.dir,
      dryRun: ctx.ws.dryRun,
      env: ctx.scope.env,
      track: (file) => ctx.ws.track(file),
    };
    return ((await fn(nodeCtx)) as Outputs | undefined) ?? {};
  }

  // Composite: own inputs and step outputs, same project/config/env/workspace.
  const scope: Scope = { ...ctx.scope, inputs, steps: {} };
  await runSteps(action.def.steps ?? [], { ...ctx, scope, dir: action.dir });
  return renderDeep(action.def.outputs ?? {}, scope);
}
