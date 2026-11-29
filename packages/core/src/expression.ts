import type { Scope } from "./types.js";

/**
 * Evaluate an `if:` expression as JavaScript with `inputs`, `config`, `steps` and `env` in scope.
 *   if: inputs.db === 'postgres'
 *   if: inputs.features.includes('auth') && !steps.hasNext.outputs.installed
 * Throws on syntax errors or bad references so typos fail loudly instead of silently skipping.
 */
export function evaluate(expr: string, scope: Scope): boolean {
  if (expr.includes("{{")) {
    throw new Error(
      `if: "${expr}" — don't use {{ }} in if:, it is already an expression. ` +
        `Write e.g. if: inputs.db === 'postgres'`,
    );
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-implied-eval
    const fn = new Function("inputs", "config", "steps", "env", `"use strict"; return (${expr});`);
    return Boolean(fn(scope.inputs, scope.config, scope.steps, scope.env));
  } catch (err) {
    throw new Error(`if: "${expr}" failed: ${(err as Error).message}`);
  }
}
