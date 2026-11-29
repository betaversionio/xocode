import path from "node:path";
import fs from "fs-extra";
import type { InputDef } from "./types.js";
import type { Outputs, StepContext } from "./steps.js";
import { render } from "./template.js";
import { expandGlob, isGlob, listFiles } from "./glob.js";
import { collectInputs } from "./inputs.js";
import { detectLanguage, detectPackageManager, packageVersion, readJsonPath } from "./detect.js";

type Args = Record<string, unknown>;
type Builtin = (args: Args, ctx: StepContext) => Promise<Outputs | void>;

function str(args: Args, key: string): string {
  const v = args[key];
  if (v === undefined || v === null || v === "") throw new Error(`missing "${key}"`);
  return String(v);
}

function optStr(args: Args, key: string): string | undefined {
  const v = args[key];
  return v === undefined || v === null ? undefined : String(v);
}

function show(value: unknown): void {
  console.log(`      → ${JSON.stringify(value)}`);
}

// ── Files from the generator ────────────────────────────────────────────────

/**
 * Files to bring in for a `from` / `to` pair:
 *   glob      → every match, keeping its path under the glob base, into the `to` dir
 *   directory → every file in it, into the `to` dir
 *   file      → `to` (or `to/<basename>` when `to` ends with "/")
 */
async function sources(ctx: StepContext, from: string, to: string): Promise<Array<{ abs: string; rel: string }>> {
  if (isGlob(from)) {
    const matches = await expandGlob(ctx.dir, from);
    if (!matches.length) throw new Error(`"${from}" matched no files in ${ctx.dir}`);
    return matches.map((m) => ({ abs: m.abs, rel: path.posix.join(to, m.rel) }));
  }
  const abs = path.join(ctx.dir, from);
  if (!(await fs.pathExists(abs))) throw new Error(`"${from}" not found in ${ctx.dir}`);
  if ((await fs.stat(abs)).isDirectory()) {
    return (await listFiles(abs)).map((f) => ({ abs: path.join(abs, f), rel: path.posix.join(to, f) }));
  }
  return [{ abs, rel: to.endsWith("/") ? path.posix.join(to, path.basename(from)) : to }];
}

const copy: Builtin = async (args, ctx) => {
  for (const f of await sources(ctx, str(args, "from"), str(args, "to"))) {
    await ctx.ws.copyIn(f.abs, f.rel);
  }
};

const template: Builtin = async (args, ctx) => {
  for (const f of await sources(ctx, str(args, "from"), str(args, "to"))) {
    const content = render(await fs.readFile(f.abs, "utf8"), ctx.scope);
    await ctx.ws.write(render(f.rel, ctx.scope), content); // file names may contain {{ }} too
  }
};

// ── Editing project files (all idempotent: re-running doesn't duplicate) ────

const append: Builtin = async (args, ctx) => {
  const file = str(args, "file");
  const content = str(args, "content");
  const existing = (await ctx.ws.exists(file)) ? await ctx.ws.read(file) : "";
  if (existing.includes(content.trim())) return console.log(`      = ${file}  (already present)`);
  const sep = existing && !existing.endsWith("\n") ? "\n" : "";
  await ctx.ws.write(file, existing + sep + content + (content.endsWith("\n") ? "" : "\n"));
};

const inject: Builtin = async (args, ctx) => {
  const file = str(args, "file");
  const content = str(args, "content");
  const after = optStr(args, "after");
  const before = optStr(args, "before");
  if (!after === !before) throw new Error(`needs exactly one of "after" or "before"`);

  const text = await ctx.ws.read(file);
  if (text.includes(content.trim())) return console.log(`      = ${file}  (already present)`);
  const marker = (after ?? before)!;
  const idx = text.indexOf(marker);
  if (idx === -1) throw new Error(`marker not found in ${file}: ${JSON.stringify(marker)}`);

  const out = after
    ? text.slice(0, idx + marker.length) + "\n" + content + text.slice(idx + marker.length)
    : text.slice(0, idx) + content + "\n" + text.slice(idx);
  await ctx.ws.write(file, out);
};

const replace: Builtin = async (args, ctx) => {
  const file = str(args, "file");
  const find = str(args, "find");
  const replacement = String(args["replace"] ?? "");
  const text = await ctx.ws.read(file);
  const pattern = args["regex"] ? new RegExp(find, "g") : find;
  await ctx.ws.write(file, typeof pattern === "string" ? text.split(pattern).join(replacement) : text.replace(pattern, replacement));
};

function setPath(obj: Record<string, unknown>, dotPath: string, value: unknown): Record<string, unknown> {
  const keys = dotPath.split(".").filter(Boolean);
  if (!keys.length) return deepMerge(obj, value as Record<string, unknown>);
  const root = { ...obj };
  let cur = root;
  for (const k of keys.slice(0, -1)) {
    const next = cur[k];
    cur[k] = next && typeof next === "object" && !Array.isArray(next) ? { ...next } : {};
    cur = cur[k] as Record<string, unknown>;
  }
  const last = keys.at(-1)!;
  const prev = cur[last];
  const bothObjects = [prev, value].every((v) => v && typeof v === "object" && !Array.isArray(v));
  cur[last] = bothObjects ? deepMerge(prev as Record<string, unknown>, value as Record<string, unknown>) : value;
  return root;
}

function deepMerge(a: Record<string, unknown>, b: Record<string, unknown>): Record<string, unknown> {
  const out = { ...a };
  for (const [k, v] of Object.entries(b ?? {})) {
    const prev = out[k];
    out[k] =
      v && typeof v === "object" && !Array.isArray(v) && prev && typeof prev === "object" && !Array.isArray(prev)
        ? deepMerge(prev as Record<string, unknown>, v as Record<string, unknown>)
        : v;
  }
  return out;
}

const json: Builtin = async (args, ctx) => {
  const file = str(args, "file");
  let data: Record<string, unknown> = {};
  if (await ctx.ws.exists(file)) {
    try {
      data = JSON.parse(await ctx.ws.read(file));
    } catch {
      throw new Error(`${file} is not valid JSON (comments aren't supported) — refusing to overwrite it`);
    }
  }
  await ctx.ws.write(file, JSON.stringify(setPath(data, optStr(args, "path") ?? "", args["value"]), null, 2) + "\n");
};

const env: Builtin = async (args, ctx) => {
  const file = optStr(args, "file") ?? ".env";
  const vars = args["variables"];
  if (!vars || typeof vars !== "object") throw new Error(`"variables" must be a map of KEY: value`);

  let text = (await ctx.ws.exists(file)) ? await ctx.ws.read(file) : "";
  for (const [key, value] of Object.entries(vars)) {
    const line = `${key}=${value ?? ""}`;
    const re = new RegExp(`^${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}=.*$`, "m");
    text = re.test(text) ? text.replace(re, line) : text + (text && !text.endsWith("\n") ? "\n" : "") + line + "\n";
  }
  await ctx.ws.write(file, text);
};

const astImport: Builtin = async (args, ctx) => {
  const file = str(args, "file");
  const from = str(args, "from");
  const names = ([] as unknown[]).concat(args["import"] ?? []).map(String);
  if (!names.length) throw new Error(`missing "import"`);
  const isDefault = Boolean(args["default"]);
  if (isDefault && names.length !== 1) throw new Error(`"default: true" takes exactly one import name`);

  // ts-morph pulls in the whole TypeScript compiler — only load it when this action runs.
  const { Project } = await import("ts-morph");
  const original = await ctx.ws.read(file);
  const sf = new Project({ useInMemoryFileSystem: true }).createSourceFile(path.basename(file), original);

  const existing = sf.getImportDeclaration(from);
  if (!existing) {
    sf.addImportDeclaration(isDefault ? { moduleSpecifier: from, defaultImport: names[0] } : { moduleSpecifier: from, namedImports: names });
  } else if (isDefault) {
    if (!existing.getDefaultImport()) existing.setDefaultImport(names[0]!);
  } else {
    const have = new Set(existing.getNamedImports().map((n) => n.getName()));
    const missing = names.filter((n) => !have.has(n));
    if (missing.length) existing.addNamedImports(missing);
  }

  await ctx.ws.write(file, sf.getFullText());
};

// ── Packages & scripts ──────────────────────────────────────────────────────

const LOCKFILES = ["package-lock.json", "pnpm-lock.yaml", "yarn.lock", "bun.lock", "bun.lockb"];

const installPkg: Builtin = async (args, ctx) => {
  const pkgs = ([] as unknown[]).concat(args["pkg"] ?? []).flatMap((p) => String(p).split(/\s+/)).filter(Boolean);
  if (!pkgs.length) throw new Error(`missing "pkg"`);
  const pm = optStr(args, "pm") ?? (await detectPackageManager(ctx.ws.cwd));
  const dev = args["dev"] ? (pm === "npm" ? " --save-dev" : " -D") : "";
  const verb = pm === "npm" ? "install" : "add";

  // The package manager rewrites these — snapshot them so undo restores them.
  for (const f of ["package.json", ...LOCKFILES]) if (await ctx.ws.exists(f)) await ctx.ws.track(f);
  ctx.ws.exec(`${pm} ${verb} ${pkgs.join(" ")}${dev}`);
};

const script: Builtin = async (args, ctx) => {
  const file = path.join(ctx.dir, str(args, "file"));
  if (!(await fs.pathExists(file))) throw new Error(`script not found: ${file}`);
  const runner = /\.(c|m)?js$/.test(file) ? "node " : file.endsWith(".sh") ? "sh " : "";
  const extra = optStr(args, "args");
  ctx.ws.exec(`${runner}"${file}"${extra ? ` ${extra}` : ""}`);
};

// ── Detection (read-only, always runs — also in dry run) ────────────────────

const detectPm: Builtin = async (_args, ctx) => {
  const value = await detectPackageManager(ctx.ws.cwd);
  show(value);
  return { value };
};

const detectLang: Builtin = async (_args, ctx) => {
  const value = await detectLanguage(ctx.ws.cwd);
  show(value);
  return { value };
};

const fileExists: Builtin = async (args, ctx) => {
  const exists = await ctx.ws.exists(str(args, "path"));
  show(exists);
  return { exists };
};

const pkgInstalled: Builtin = async (args, ctx) => {
  const version = await packageVersion(ctx.ws.cwd, str(args, "pkg"));
  show(version ?? false);
  return { installed: version !== undefined, version: version ?? null };
};

const readJson: Builtin = async (args, ctx) => {
  const value = await readJsonPath(ctx.ws.cwd, str(args, "file"), str(args, "path"));
  show(value ?? null);
  return { value: value ?? null };
};

// ── Interaction ─────────────────────────────────────────────────────────────

const ask: Builtin = async (args) => {
  const inputs = args["inputs"];
  if (!inputs || typeof inputs !== "object") throw new Error(`"inputs" must be a map of input definitions`);
  return collectInputs(inputs as Record<string, InputDef>);
};

const message: Builtin = async (args) => {
  const icon = { info: "ℹ", warn: "⚠", success: "✔" }[optStr(args, "level") ?? "info"] ?? "ℹ";
  console.log(`    ${icon} ${str(args, "message")}`);
};

export const builtins: Record<string, Builtin> = {
  // files
  "xo/copy": copy,
  "xo/template": template,
  "xo/append": append,
  "xo/inject": inject,
  "xo/replace": replace,
  "xo/json": json,
  "xo/env": env,
  "xo/ast-import": astImport,
  // packages & scripts
  "xo/install-pkg": installPkg,
  "xo/script": script,
  // detection
  "xo/detect-pm": detectPm,
  "xo/detect-lang": detectLang,
  "xo/file-exists": fileExists,
  "xo/pkg-installed": pkgInstalled,
  "xo/read-json": readJson,
  // interaction
  "xo/ask": ask,
  "xo/message": message,
};
