import path from "node:path";
import os from "node:os";
import fs from "fs-extra";

// Short names for sources: `xo link` stores name → local dir or @github ref.
const LINKS_PATH = path.join(os.homedir(), ".xo", "links.json");

export interface Link {
  name: string;
  source: string; // absolute dir or @github/... ref
  linkedAt: string;
}

type LinkFile = Record<string, Omit<Link, "name">>;

async function read(): Promise<LinkFile> {
  if (!(await fs.pathExists(LINKS_PATH))) return {};
  return fs.readJson(LINKS_PATH).catch(() => ({}));
}

async function write(data: LinkFile): Promise<void> {
  await fs.ensureDir(path.dirname(LINKS_PATH));
  await fs.writeJson(LINKS_PATH, data, { spaces: 2 });
}

export async function addLink(name: string, source: string): Promise<void> {
  const links = await read();
  links[name] = { source, linkedAt: new Date().toISOString() };
  await write(links);
}

export async function removeLink(name: string): Promise<boolean> {
  const links = await read();
  if (!links[name]) return false;
  delete links[name];
  await write(links);
  return true;
}

export async function resolveLink(name: string): Promise<string | null> {
  return (await read())[name]?.source ?? null;
}

export async function listLinks(): Promise<Link[]> {
  return Object.entries(await read()).map(([name, l]) => ({ name, ...l }));
}
