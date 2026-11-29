import path from "node:path";
import fs from "fs-extra";
import type { DetectRule } from "./types.js";

async function readJson(file: string): Promise<Record<string, unknown> | undefined> {
  if (!(await fs.pathExists(file))) return undefined;
  return fs.readJson(file).catch(() => undefined);
}

export async function detectPackageManager(cwd: string): Promise<string> {
  const has = (f: string) => fs.pathExists(path.join(cwd, f));
  if (await has("pnpm-lock.yaml")) return "pnpm";
  if ((await has("bun.lockb")) || (await has("bun.lock"))) return "bun";
  if (await has("yarn.lock")) return "yarn";
  return "npm";
}

export async function detectLanguage(cwd: string): Promise<string> {
  const has = (f: string) => fs.pathExists(path.join(cwd, f));
  if (await has("tsconfig.json")) return "typescript";
  if ((await packageVersion(cwd, "typescript")) !== undefined) return "typescript";
  if (await has("pubspec.yaml")) return "dart";
  if (await has("go.mod")) return "go";
  if (await has("Cargo.toml")) return "rust";
  if ((await has("requirements.txt")) || (await has("pyproject.toml"))) return "python";
  if (await has("package.json")) return "javascript";
  return "unknown";
}

/** Version range of a package from package.json (deps, devDeps, peerDeps), or undefined. */
export async function packageVersion(cwd: string, pkg: string): Promise<string | undefined> {
  const json = (await readJson(path.join(cwd, "package.json"))) as
    | Record<string, Record<string, string> | undefined>
    | undefined;
  if (!json) return undefined;
  return json.dependencies?.[pkg] ?? json.devDependencies?.[pkg] ?? json.peerDependencies?.[pkg];
}

export async function readJsonPath(cwd: string, file: string, dotPath: string): Promise<unknown> {
  let cur: unknown = await readJson(path.join(cwd, file));
  for (const key of dotPath.split(".").filter(Boolean)) {
    if (cur === null || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[key];
  }
  return cur;
}

async function checkRule(rule: DetectRule, cwd: string): Promise<boolean> {
  let value: string | undefined;
  if (rule.file !== undefined) {
    value = (await fs.pathExists(path.join(cwd, rule.file))) ? rule.file : undefined;
  } else if (rule.pkg !== undefined) {
    value = await packageVersion(cwd, rule.pkg);
  } else {
    throw new Error(`detects: each rule needs "file" or "pkg": ${JSON.stringify(rule)}`);
  }

  if (rule.equals !== undefined) return value === rule.equals;
  if (rule.matches !== undefined) return value !== undefined && new RegExp(rule.matches).test(value);
  return (value !== undefined) === (rule.exists ?? true);
}

/** Returns the rules that did not match. */
export async function failedDetects(rules: DetectRule[], cwd: string): Promise<DetectRule[]> {
  const results = await Promise.all(rules.map((r) => checkRule(r, cwd)));
  return rules.filter((_, i) => !results[i]);
}
