import prompts from "prompts";
import type { WorkflowChoice, WorkflowInput } from "../types.js";

function normalizeChoice(c: WorkflowChoice): { title: string; value: string } {
  if (typeof c === "string") return { title: c, value: c };
  return { title: c.label ?? c.value, value: c.value };
}

export async function collectInputs(
  inputs: Record<string, WorkflowInput>,
  prefilled: Record<string, unknown> = {},
): Promise<Record<string, unknown>> {
  // Normalize prefilled values for each input type.
  const normalized: Record<string, unknown> = {};
  for (const [name, input] of Object.entries(inputs)) {
    const raw = prefilled[name];
    if (raw !== undefined) {
      if (input.type === "multiselect" && typeof raw === "string") {
        normalized[name] = raw.split(",").map((s) => s.trim()).filter(Boolean);
      } else if (input.type === "confirm") {
        normalized[name] = raw === true || raw === "true" || raw === "yes";
      } else {
        normalized[name] = raw;
      }
    } else if (input.default !== undefined) {
      // Apply defaults silently for all types when no prefill is given.
      if (input.type === "multiselect") {
        normalized[name] = typeof input.default === "string"
          ? input.default.split(",").map((s) => s.trim()).filter(Boolean)
          : input.default;
      } else {
        normalized[name] = input.default;
      }
    }
  }

  // Only prompt for inputs that have no prefill and no default.
  const toPrompt = Object.entries(inputs).filter(([name]) => normalized[name] === undefined);
  if (toPrompt.length === 0) return normalized;

  const questions: prompts.PromptObject[] = toPrompt.map(([name, input]) => {
    const message =
      input.prompt ?? input.description ?? name;

    const base = { name, message };

    if (input.type === "confirm") {
      return {
        ...base,
        type: "confirm" as const,
        initial: input.default === true || input.default === "true",
      };
    }

    if (
      input.type === "select" ||
      input.type === "multiselect" ||
      (input.type as string) === "list"
    ) {
      const choices = (input.choices ?? []).map(normalizeChoice);
      const initialIndex = input.default
        ? (input.choices ?? [])
            .map(normalizeChoice)
            .findIndex((c) => c.value === String(input.default))
        : 0;

      if (input.type === "multiselect") {
        return { ...base, type: "multiselect" as const, choices };
      }
      return {
        ...base,
        type: "select" as const,
        choices,
        initial: Math.max(0, initialIndex),
      };
    }

    // Default: text input
    return {
      ...base,
      type: "text" as const,
      initial: input.default !== undefined ? String(input.default) : undefined,
      validate: (v: string) => {
        if (input.required && v.trim() === "") return `${name} is required`;
        if (input.pattern && !new RegExp(input.pattern).test(v))
          return `${name} must match pattern: ${input.pattern}`;
        if (input.min !== undefined && v.length < input.min)
          return `${name} must be at least ${input.min} characters`;
        if (input.max !== undefined && v.length > input.max)
          return `${name} must be at most ${input.max} characters`;
        return true;
      },
    };
  });

  const answers = await prompts(questions, {
    onCancel: () => {
      process.exit(0);
    },
  });

  return { ...normalized, ...answers };
}
