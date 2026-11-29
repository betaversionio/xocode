import prompts from "prompts";
import type { InputChoice, InputDef } from "./types.js";

function choice(c: InputChoice): { title: string; value: string } {
  return typeof c === "string" ? { title: c, value: c } : { title: c.label ?? c.value, value: c.value };
}

const toList = (v: unknown): string[] =>
  Array.isArray(v) ? v.map(String) : String(v).split(",").map((s) => s.trim()).filter(Boolean);

/** Coerce a pre-filled (CLI string) or default value to the input's type. */
function coerce(def: InputDef, raw: unknown): unknown {
  if (def.type === "confirm") return raw === true || raw === "true" || raw === "yes" || raw === "y";
  if (def.type === "multiselect") return toList(raw);
  return raw;
}

/** Returns an error message, or null when the value is valid. */
function validate(name: string, def: InputDef, value: unknown): string | null {
  if (def.type === "select" && def.choices?.length) {
    const allowed = def.choices.map((c) => choice(c).value);
    if (!allowed.includes(String(value))) return `${name} must be one of: ${allowed.join(", ")}`;
  }
  if (def.type === "multiselect" && def.choices?.length) {
    const allowed = def.choices.map((c) => choice(c).value);
    const bad = (value as string[]).filter((v) => !allowed.includes(v));
    if (bad.length) return `${name}: unknown choice(s) ${bad.join(", ")} (allowed: ${allowed.join(", ")})`;
  }
  if (def.type === undefined || def.type === "text") {
    const s = String(value ?? "");
    if (def.required && s.trim() === "") return `${name} is required`;
    if (def.pattern && !new RegExp(def.pattern).test(s)) return `${name} must match ${def.pattern}`;
    if (def.min !== undefined && s.length < def.min) return `${name} must be at least ${def.min} characters`;
    if (def.max !== undefined && s.length > def.max) return `${name} must be at most ${def.max} characters`;
  }
  return null;
}

function question(name: string, def: InputDef): prompts.PromptObject {
  const message = def.prompt ?? def.description ?? name;
  switch (def.type) {
    case "confirm":
      return { name, message, type: "confirm", initial: false };
    case "select":
      return { name, message, type: "select", choices: (def.choices ?? []).map(choice) };
    case "multiselect":
      return { name, message, type: "multiselect", choices: (def.choices ?? []).map(choice), instructions: false };
    default:
      return {
        name,
        message,
        type: "text",
        validate: (v: string) => validate(name, def, v) ?? true,
      };
  }
}

/**
 * Resolve inputs: pre-filled value → default → interactive prompt.
 * Pre-filled and default values are validated; invalid ones throw.
 */
export async function collectInputs(
  defs: Record<string, InputDef>,
  prefilled: Record<string, unknown> = {},
): Promise<Record<string, unknown>> {
  const values: Record<string, unknown> = {};
  const ask: prompts.PromptObject[] = [];

  for (const [name, def] of Object.entries(defs)) {
    const raw = prefilled[name] ?? def.default;
    if (raw === undefined) {
      ask.push(question(name, def));
      continue;
    }
    const value = coerce(def, raw);
    const err = validate(name, def, value);
    if (err) throw new Error(`Invalid input: ${err}`);
    values[name] = value;
  }

  if (ask.length) {
    if (!process.stdin.isTTY) {
      throw new Error(
        `Missing input(s): ${ask.map((q) => String(q.name)).join(", ")}. ` +
          `Pass them with -i key=value (no TTY to prompt).`,
      );
    }
    let cancelled = false;
    const answers = await prompts(ask, { onCancel: () => { cancelled = true; return false; } });
    if (cancelled) throw new Error("Cancelled.");
    Object.assign(values, answers);
  }

  return values;
}
