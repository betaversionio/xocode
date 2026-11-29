import path from "node:path";
import os from "node:os";
import fs from "fs-extra";

const CONFIG_PATH = path.join(os.homedir(), ".xo", "config.json");

export interface GlobalConfig {
  autoUpdate: boolean;
  githubToken?: string;
}

const DEFAULTS: GlobalConfig = { autoUpdate: true };

export const CONFIG_KEYS: Record<keyof GlobalConfig, { description: string; type: "boolean" | "string" }> = {
  autoUpdate: { description: "Show a notice when a newer xo is published (checked once a day)", type: "boolean" },
  githubToken: { description: "GitHub token for private repos and higher rate limits (XO_GITHUB_TOKEN overrides)", type: "string" },
};

function assertKey(key: string): asserts key is keyof GlobalConfig {
  if (!(key in CONFIG_KEYS)) throw new Error(`Unknown config key "${key}". Valid keys: ${Object.keys(CONFIG_KEYS).join(", ")}`);
}

export async function readGlobalConfig(): Promise<GlobalConfig> {
  const stored = (await fs.pathExists(CONFIG_PATH)) ? await fs.readJson(CONFIG_PATH).catch(() => ({})) : {};
  return { ...DEFAULTS, ...stored };
}

export async function getConfigValue(key: string): Promise<unknown> {
  assertKey(key);
  return (await readGlobalConfig())[key];
}

export async function setConfigValue(key: string, raw: string): Promise<void> {
  assertKey(key);
  let value: unknown = raw;
  if (CONFIG_KEYS[key].type === "boolean") {
    if (raw !== "true" && raw !== "false") throw new Error(`"${key}" must be true or false`);
    value = raw === "true";
  }
  await fs.outputJson(CONFIG_PATH, { ...(await readGlobalConfig()), [key]: value }, { spaces: 2 });
}

export async function unsetConfigValue(key: string): Promise<void> {
  assertKey(key);
  const { [key]: _removed, ...rest } = await readGlobalConfig();
  await fs.outputJson(CONFIG_PATH, rest, { spaces: 2 });
}
