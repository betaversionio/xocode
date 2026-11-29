import path from "node:path";
import { spawnSync } from "node:child_process";
import fs from "fs-extra";
import { snapshotDir, type FileChange } from "./state.js";

/**
 * All project file writes go through here. It:
 *  - keeps writes inside the project root
 *  - snapshots a file before its first write so `xo undo` can restore it
 *  - turns writes and commands into log lines when dryRun is on
 */
export class Workspace {
  private changes = new Map<string, FileChange>();

  constructor(
    readonly cwd: string,
    readonly opId: string,
    readonly dryRun: boolean,
  ) {}

  /** Project-relative path → absolute, refusing anything outside the project. */
  resolve(rel: string): string {
    const abs = path.resolve(this.cwd, rel);
    const r = path.relative(this.cwd, abs);
    if (r === "" || r.startsWith("..") || path.isAbsolute(r)) {
      throw new Error(`Refusing to write outside the project: ${rel}`);
    }
    return abs;
  }

  exists(rel: string): Promise<boolean> {
    return fs.pathExists(path.resolve(this.cwd, rel));
  }

  async read(rel: string): Promise<string> {
    const abs = path.resolve(this.cwd, rel);
    if (!(await fs.pathExists(abs))) throw new Error(`File not found: ${rel}`);
    return fs.readFile(abs, "utf8");
  }

  /** Record a file as about to change. Idempotent per file. */
  async track(rel: string): Promise<void> {
    const abs = this.resolve(rel);
    const key = path.relative(this.cwd, abs).split(path.sep).join("/");
    if (this.changes.has(key) || this.dryRun) return;

    if (await fs.pathExists(abs)) {
      if ((await fs.stat(abs)).isDirectory()) throw new Error(`Expected a file but found a directory: ${key}`);
      await fs.copy(abs, path.join(snapshotDir(this.cwd, this.opId), key));
      this.changes.set(key, { path: key, change: "modified" });
    } else {
      this.changes.set(key, { path: key, change: "created" });
    }
  }

  async write(rel: string, content: string | Buffer): Promise<void> {
    const abs = this.resolve(rel);
    const existed = await fs.pathExists(abs);
    if (existed && (await fs.readFile(abs)).equals(Buffer.from(content))) {
      console.log(`      = ${rel}  (unchanged)`);
      return;
    }
    console.log(`      ${existed ? "~" : "+"} ${rel}${this.dryRun ? "  (dry run)" : ""}`);
    if (this.dryRun) return;
    await this.track(rel);
    await fs.outputFile(this.resolve(rel), content);
  }

  /** Copy a file from outside the project (e.g. a generator dir) into it. */
  async copyIn(srcAbs: string, rel: string): Promise<void> {
    if (!(await fs.pathExists(srcAbs))) throw new Error(`Source not found: ${srcAbs}`);
    await this.write(rel, await fs.readFile(srcAbs));
  }

  /** Run a shell command in the project. Not tracked by undo. */
  exec(command: string, subdir?: string): void {
    const cwd = subdir ? path.resolve(this.cwd, subdir) : this.cwd;
    console.log(`      $ ${command}${this.dryRun ? "  (dry run)" : ""}`);
    if (this.dryRun) return;
    const res = spawnSync(command, { cwd, shell: true, stdio: "inherit" });
    if (res.status !== 0) throw new Error(`Command failed (exit ${res.status ?? res.signal}): ${command}`);
  }

  changedFiles(): FileChange[] {
    return [...this.changes.values()];
  }
}
