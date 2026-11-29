import path from "node:path";
import fs from "fs-extra";

// Per-project state: <project>/.xo/state.json + .xo/snapshots/<opId>/<file> (original contents).

export interface FileChange {
  path: string; // relative to the project root
  change: "created" | "modified";
}

export interface Operation {
  id: string;
  name: string;   // workflow name (what `requires` / `conflicts` match against)
  source: string; // what was passed to `xo`
  timestamp: string;
  status: "ok" | "failed";
  files: FileChange[];
}

interface StateFile {
  operations: Operation[];
}

const stateDir = (cwd: string) => path.join(cwd, ".xo");
const statePath = (cwd: string) => path.join(stateDir(cwd), "state.json");
export const snapshotDir = (cwd: string, opId: string) => path.join(stateDir(cwd), "snapshots", opId);

async function read(cwd: string): Promise<StateFile> {
  const file = statePath(cwd);
  if (!(await fs.pathExists(file))) return { operations: [] };
  const data = await fs.readJson(file).catch(() => null);
  return Array.isArray(data?.operations) ? data : { operations: [] };
}

async function write(cwd: string, state: StateFile): Promise<void> {
  await fs.outputJson(statePath(cwd), state, { spaces: 2 });
  // Keep .xo out of git by default. To share history (requires/conflicts across a team),
  // change this file to ignore only `snapshots/`.
  const ignore = path.join(stateDir(cwd), ".gitignore");
  if (!(await fs.pathExists(ignore))) await fs.writeFile(ignore, "*\n");
}

export async function recordOperation(cwd: string, op: Operation): Promise<void> {
  const state = await read(cwd);
  state.operations.push(op);
  await write(cwd, state);
}

export async function listOperations(cwd: string): Promise<Operation[]> {
  return (await read(cwd)).operations;
}

/** Names of workflows that ran successfully in this project. */
export async function appliedWorkflows(cwd: string): Promise<string[]> {
  return (await listOperations(cwd)).filter((o) => o.status === "ok").map((o) => o.name);
}

/** Remove empty directories from `dir` up to (not including) `root`. */
async function pruneEmptyDirs(dir: string, root: string): Promise<void> {
  while (dir.startsWith(root + path.sep)) {
    const entries = await fs.readdir(dir).catch(() => null);
    if (!entries || entries.length > 0) return;
    await fs.rmdir(dir);
    dir = path.dirname(dir);
  }
}

/** Revert the most recent operation: delete files it created, restore files it modified. */
export async function undoLastOperation(cwd: string): Promise<Operation | null> {
  const state = await read(cwd);
  const op = state.operations.at(-1);
  if (!op) return null;

  const snaps = snapshotDir(cwd, op.id);
  for (const f of [...op.files].reverse()) {
    const abs = path.join(cwd, f.path);
    if (f.change === "created") {
      await fs.remove(abs);
      await pruneEmptyDirs(path.dirname(abs), cwd);
    } else {
      const snap = path.join(snaps, f.path);
      if (!(await fs.pathExists(snap))) throw new Error(`Snapshot missing for ${f.path} — cannot restore it`);
      await fs.copy(snap, abs, { overwrite: true });
    }
  }

  await fs.remove(snaps);
  state.operations.pop();
  await write(cwd, state);
  return op;
}
