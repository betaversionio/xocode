import { Command } from "commander";
import chalk from "chalk";
import { execSync } from "node:child_process";
import path from "node:path";
import os from "node:os";
import fs from "fs-extra";
import prompts from "prompts";
import { parse as parseYaml } from "yaml";
import {
  runWorkflow,
  WorkflowError,
  undoLastOperation,
  listOperations,
  addLink,
  removeLink,
  listLinks,
  isGitHubRef,
  parseGitHubRef,
  isPathSource,
  WORKFLOW_FILES,
  GITHUB_CACHE_DIR,
} from "@xo/core";
import { installSkill, skillDir, SKILL_FILES } from "./skill.js";
import { readGlobalConfig, getConfigValue, setConfigValue, unsetConfigValue, CONFIG_KEYS } from "./global-config.js";

declare const __PKG_VERSION__: string;
const PACKAGE = "@betaversion/xo";
const OLD_PACKAGE = "@xo-code/cli"; // previous npm name

const program = new Command();

program
  .name("xo")
  .description("Run generator workflows from GitHub or local folders against your project")
  .version(__PKG_VERSION__)
  .showHelpAfterError("(run xo --help for usage)");

function fail(err: unknown): never {
  console.error(chalk.red(`\n✖ ${(err as Error).message}`));
  if (err instanceof WorkflowError && err.operation) {
    console.error(chalk.dim(`  ${err.operation.files.length} file(s) were changed before the failure. Run ${chalk.white("xo undo")} to revert them.`));
  }
  process.exit(1);
}

function collect(val: string, acc: string[]): string[] {
  return [...acc, val];
}

function parseInputFlags(flags: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const flag of flags) {
    const eq = flag.indexOf("=");
    if (eq < 1) throw new Error(`-i expects key=value, got "${flag}"`);
    out[flag.slice(0, eq)] = flag.slice(eq + 1);
  }
  return out;
}

// ─── xo <source> ─────────────────────────────────────────────────────────────

program
  .command("use <source>", { isDefault: true })
  .summary("run a workflow (default command: `xo <source>`)")
  .description(
    "Run a workflow against the current project.\n\n" +
      "Sources:\n" +
      "  @github/owner/repo[/path][@tag|#branch]   from GitHub\n" +
      "  ./path/to/generator                       from a local folder\n" +
      "  name                                      a name created with `xo link`",
  )
  .option("-i, --input <key=value>", "answer an input up front (repeatable)", collect, [])
  .option("-d, --dir <path>", "project directory to run in (created if missing)", ".")
  .option("--dry-run", "show what would change without writing files or running commands")
  .option("--fresh", "re-download GitHub sources even if cached")
  .action(async (source: string, opts: { input: string[]; dir: string; dryRun?: boolean; fresh?: boolean }) => {
    try {
      const cwd = path.resolve(opts.dir);
      console.log(chalk.bold(`\nxo ${chalk.cyan(source)}${opts.dryRun ? chalk.yellow("  (dry run)") : ""}\n`));
      const result = await runWorkflow(source, cwd, {
        dryRun: opts.dryRun,
        fresh: opts.fresh,
        inputs: parseInputFlags(opts.input),
      });
      if (!result.operation) {
        console.log(chalk.yellow("\nDry run — nothing was written."));
        return;
      }
      const n = result.operation.files.length;
      console.log(chalk.green(`\n✔ ${chalk.bold(result.workflow.name)} done`) + chalk.dim(` — ${n} file(s) changed`));
      if (n) console.log(chalk.dim(`  Run ${chalk.white("xo undo")} to revert.`));
    } catch (err) {
      fail(err);
    }
  });

// ─── xo undo / history ───────────────────────────────────────────────────────

program
  .command("undo")
  .description("Revert the last workflow run in this project")
  .option("-d, --dir <path>", "project directory", ".")
  .option("--all", "revert every recorded run, newest first")
  .action(async (opts: { dir: string; all?: boolean }) => {
    try {
      const cwd = path.resolve(opts.dir);
      let count = 0;
      for (;;) {
        const op = await undoLastOperation(cwd);
        if (!op) break;
        count++;
        console.log(chalk.green(`✔ Reverted ${chalk.bold(op.name)}`) + chalk.dim(` — ${op.files.length} file(s) restored`));
        for (const f of op.files) console.log(chalk.dim(`  ${f.change === "created" ? "-" : "↺"} ${f.path}`));
        if (!opts.all) break;
      }
      if (!count) console.log(chalk.yellow("Nothing to undo."));
    } catch (err) {
      fail(err);
    }
  });

program
  .command("history")
  .description("List workflows run in this project (newest last)")
  .option("-d, --dir <path>", "project directory", ".")
  .action(async (opts: { dir: string }) => {
    const ops = await listOperations(path.resolve(opts.dir));
    if (!ops.length) return console.log(chalk.dim("No workflows have been run here."));
    for (const op of ops) {
      const status = op.status === "ok" ? chalk.green("ok    ") : chalk.red("failed");
      console.log(
        `  ${chalk.dim(new Date(op.timestamp).toLocaleString())}  ${status}  ${chalk.cyan(op.name.padEnd(24))} ` +
          chalk.dim(`${op.files.length} file(s)  ${op.source}`),
      );
    }
  });

// ─── xo link / unlink / links ────────────────────────────────────────────────

async function workflowName(dir: string): Promise<string | undefined> {
  for (const f of WORKFLOW_FILES) {
    const file = path.join(dir, f);
    if (await fs.pathExists(file)) return (parseYaml(await fs.readFile(file, "utf8")) as { name?: string })?.name;
  }
  return undefined;
}

program
  .command("link [source]")
  .description("Give a source a short name, e.g. `xo link . --as ui` then `xo ui`")
  .option("--as <name>", "name to use (default: the workflow's name, or the last path segment)")
  .action(async (source = ".", opts: { as?: string }) => {
    try {
      let target = source;
      let name = opts.as;
      if (isGitHubRef(source)) {
        const ref = parseGitHubRef(source);
        if (!ref) throw new Error(`Invalid GitHub source "${source}"`);
        name ??= (ref.subpath ?? ref.repo).split("/").pop();
      } else if (isPathSource(source) || (await fs.pathExists(source))) {
        // Any existing directory works here (`xo link examples/foo`), not just ./-prefixed paths
        target = path.resolve(source);
        if (!(await fs.pathExists(target))) throw new Error(`No such directory: ${target}`);
        name ??= (await workflowName(target)) ?? path.basename(target);
      } else {
        throw new Error(`"${source}" is not an existing directory or an @github ref`);
      }
      await addLink(name!, target);
      console.log(chalk.green(`✔ ${chalk.bold(name)} → ${target}`));
      console.log(chalk.dim(`  Run it with ${chalk.white(`xo ${name}`)}`));
    } catch (err) {
      fail(err);
    }
  });

program
  .command("unlink <name>")
  .description("Remove a name created with `xo link`")
  .action(async (name: string) => {
    if (await removeLink(name)) console.log(chalk.green(`✔ Removed ${chalk.bold(name)}`));
    else console.log(chalk.yellow(`No link named "${name}".`));
  });

program
  .command("links")
  .description("List names created with `xo link`")
  .action(async () => {
    const links = await listLinks();
    if (!links.length) return console.log(chalk.dim("No links. Create one with: xo link <source> --as <name>"));
    for (const l of links) console.log(`  ${chalk.cyan(l.name.padEnd(24))} ${chalk.dim(l.source)}`);
  });

// ─── xo init ─────────────────────────────────────────────────────────────────

program
  .command("init [dir]")
  .description("Scaffold a new generator (workflow.yaml + templates/)")
  .option("--name <name>", "generator name (default: folder name)")
  .option("--description <text>", "one-line description")
  .action(async (dir = ".", opts: { name?: string; description?: string }) => {
    try {
      const target = path.resolve(dir);
      if (await fs.pathExists(path.join(target, "workflow.yaml"))) throw new Error(`${target} already has a workflow.yaml`);

      let { name, description } = opts;
      // Prompt only for what wasn't passed, and only when someone can answer.
      if (process.stdin.isTTY && (!name || description === undefined)) {
        const answers = (await prompts(
          [
            ...(name ? [] : [{ type: "text" as const, name: "name", message: "Generator name", initial: path.basename(target) }]),
            ...(description !== undefined ? [] : [{ type: "text" as const, name: "description", message: "Description" }]),
          ],
          { onCancel: () => process.exit(0) },
        )) as { name?: string; description?: string };
        name ??= answers.name;
        description ??= answers.description;
      }
      name = name?.trim() || path.basename(target);
      description = description?.trim() || "";

      await fs.outputFile(path.join(target, "workflow.yaml"), initWorkflow(name, description));
      await fs.outputFile(path.join(target, "templates", "hello.md"), "# Hello, {{ inputs.name }}!\n");
      await fs.outputFile(
        path.join(target, "README.md"),
        `# ${name}\n\n${description || "An xo generator."}\n\n\`\`\`bash\nxo @github/<owner>/<repo>\n\`\`\`\n\nLocal testing:\n\n\`\`\`bash\nxo link . --as ${name}\nxo ${name} --dry-run\n\`\`\`\n`,
      );

      console.log(chalk.green(`\n✔ Created generator ${chalk.bold(name)} in ${target}\n`));
      console.log(chalk.dim(`  Try it:  cd somewhere-else && xo ${target} --dry-run`));
    } catch (err) {
      fail(err);
    }
  });

function initWorkflow(name: string, description: string): string {
  return `name: ${name}
description: ${description || name}

inputs:
  name:
    prompt: Your name?
    default: world

steps:
  - uses: xo/template
    with:
      from: templates/hello.md
      to: HELLO.md

  # More examples:
  # - id: pm
  #   uses: xo/detect-pm
  # - if: steps.pm.outputs.value === 'pnpm'
  #   run: pnpm install
`;
}

// ─── xo skill ────────────────────────────────────────────────────────────────

const skillCmd = program.command("skill").description("Agent skill that teaches AI coding agents how to use and write xo generators");

skillCmd
  .command("install")
  .description("Install the skill for Claude Code (~/.claude/skills/xo, or ./.claude/skills/xo with --project)")
  .option("--project", "install into this project instead of your user directory")
  .option("--dir <path>", "install into a custom directory")
  .action(async (opts: { project?: boolean; dir?: string }) => {
    try {
      const dir = opts.dir ? path.resolve(opts.dir) : skillDir(Boolean(opts.project));
      const files = await installSkill(dir);
      console.log(chalk.green(`✔ Installed xo skill (${__PKG_VERSION__}) → ${dir}`));
      console.log(chalk.dim(`  ${files.join(", ")}`));
    } catch (err) {
      fail(err);
    }
  });

skillCmd
  .command("print [file]")
  .description(`Print the skill to stdout (${Object.keys(SKILL_FILES).join(", ")}; default SKILL.md)`)
  .action((file = "SKILL.md") => {
    const content = SKILL_FILES[file];
    if (!content) fail(new Error(`Unknown file "${file}". One of: ${Object.keys(SKILL_FILES).join(", ")}`));
    process.stdout.write(content);
  });

// ─── xo cache ────────────────────────────────────────────────────────────────

const cache = program.command("cache").description("Manage downloaded GitHub sources (~/.xo/cache)");

cache
  .command("list")
  .description("List cached repos")
  .action(async () => {
    const rows: string[] = [];
    for (const owner of await fs.readdir(GITHUB_CACHE_DIR).catch(() => [] as string[])) {
      for (const repo of await fs.readdir(path.join(GITHUB_CACHE_DIR, owner)).catch(() => [] as string[])) {
        for (const ref of await fs.readdir(path.join(GITHUB_CACHE_DIR, owner, repo)).catch(() => [] as string[])) {
          rows.push(`  ${chalk.cyan(`@github/${owner}/${repo}`)} ${chalk.dim(ref)}`);
        }
      }
    }
    console.log(rows.length ? rows.join("\n") : chalk.dim("Cache is empty."));
  });

cache
  .command("clear [owner]")
  .description("Delete cached repos (all, or one owner's)")
  .action(async (owner?: string) => {
    await fs.remove(owner ? path.join(GITHUB_CACHE_DIR, owner) : GITHUB_CACHE_DIR);
    console.log(chalk.green(`✔ Cleared ${owner ? `@github/${owner}` : "cache"}`));
  });

// ─── xo config ───────────────────────────────────────────────────────────────

const config = program.command("config").description("Global settings (~/.xo/config.json)");

config
  .command("list")
  .description("Show all settings")
  .action(async () => {
    const current = await readGlobalConfig();
    for (const [key, meta] of Object.entries(CONFIG_KEYS)) {
      let value = current[key as keyof typeof current];
      if (key === "githubToken" && typeof value === "string") value = `${value.slice(0, 4)}…`;
      console.log(`  ${chalk.cyan(key.padEnd(12))} ${value === undefined ? chalk.dim("(not set)") : String(value)}`);
      console.log(`  ${" ".repeat(12)} ${chalk.dim(meta.description)}`);
    }
  });

config
  .command("get <key>")
  .action(async (key: string) => {
    try {
      const value = await getConfigValue(key);
      console.log(value === undefined ? chalk.dim("(not set)") : String(value));
    } catch (err) {
      fail(err);
    }
  });

config
  .command("set <key> <value>")
  .action(async (key: string, value: string) => {
    try {
      await setConfigValue(key, value);
      console.log(chalk.green(`✔ ${key} set`));
    } catch (err) {
      fail(err);
    }
  });

config
  .command("unset <key>")
  .action(async (key: string) => {
    try {
      await unsetConfigValue(key);
      console.log(chalk.green(`✔ ${key} unset`));
    } catch (err) {
      fail(err);
    }
  });

// ─── updates ─────────────────────────────────────────────────────────────────

function isNewer(latest: string, current: string): boolean {
  const a = latest.split(".").map(Number);
  const b = current.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0);
  return false;
}

async function latestVersion(timeoutMs?: number): Promise<string> {
  const res = await fetch(`https://registry.npmjs.org/${PACKAGE}/latest`, {
    signal: timeoutMs ? AbortSignal.timeout(timeoutMs) : undefined,
  });
  if (!res.ok) throw new Error(`npm registry returned ${res.status}`);
  return ((await res.json()) as { version: string }).version;
}

program
  .command("self-update")
  .description("Update xo to the latest version")
  .action(async () => {
    try {
      // A dev build linked from a checkout (`npm link` / `pnpm link:cli`) isn't under node_modules;
      // installing over it fails (the `xo` bin is taken) and would replace your local build anyway.
      const self = fs.realpathSync(process.argv[1] ?? "");
      if (!self.split(path.sep).includes("node_modules")) {
        const repo = path.resolve(path.dirname(self), "../../..");
        console.log(chalk.yellow(`This xo is a local build linked from ${repo}.`));
        console.log(chalk.dim(`  Update it with: git pull && pnpm link:cli   (in that repo)`));
        console.log(chalk.dim(`  Or switch to the npm release: npm unlink -g ${PACKAGE} && npm install -g ${PACKAGE}`));
        return;
      }

      const latest = await latestVersion();
      if (!isNewer(latest, __PKG_VERSION__)) return console.log(chalk.green(`✔ Already on the latest (${__PKG_VERSION__})`));
      console.log(`Updating ${__PKG_VERSION__} → ${chalk.green(latest)}`);
      // The CLI used to be published as @xo-code/cli; it owns the same `xo` bin, so remove it first.
      try {
        execSync(`npm ls -g ${OLD_PACKAGE} --depth=0`, { stdio: "ignore" });
        console.log(chalk.dim(`  Removing the old ${OLD_PACKAGE} package…`));
        execSync(`npm uninstall -g ${OLD_PACKAGE}`, { stdio: "inherit" });
      } catch {
        // not installed
      }
      execSync(`npm install -g ${PACKAGE}@${latest}`, { stdio: "inherit" });
    } catch (err) {
      fail(err);
    }
  });

const UPDATE_CACHE = path.join(os.homedir(), ".xo", "update-check.json");
const DAY = 24 * 60 * 60 * 1000;

program.hook("postAction", async () => {
  try {
    if (!(await readGlobalConfig()).autoUpdate) return;
    let state = (await fs.readJson(UPDATE_CACHE).catch(() => null)) as { lastCheck: number; latest: string } | null;
    if (!state || Date.now() - state.lastCheck > DAY) {
      state = { lastCheck: Date.now(), latest: await latestVersion(3000) };
      await fs.outputJson(UPDATE_CACHE, state);
    }
    if (isNewer(state.latest, __PKG_VERSION__)) {
      console.log(chalk.dim(`\n  Update available ${__PKG_VERSION__} → `) + chalk.green(state.latest) + chalk.dim(`  run xo self-update`));
    }
  } catch {
    // best effort
  }
});

// ─── main ────────────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  const { githubToken } = await readGlobalConfig();
  if (githubToken && !process.env["XO_GITHUB_TOKEN"]) process.env["XO_GITHUB_TOKEN"] = githubToken;
  if (process.argv.length <= 2) program.help(); // bare `xo` → help, not "missing source"
  await program.parseAsync();
}

void main();
