import path from "node:path";
import os from "node:os";
import fs from "fs-extra";
// The agent skill lives in <repo>/skills/xo and is bundled into the CLI, so it always matches this version.
import skill from "../../../skills/xo/SKILL.md";
import reference from "../../../skills/xo/reference.md";
import examples from "../../../skills/xo/examples.md";

export const SKILL_FILES: Record<string, string> = {
  "SKILL.md": skill,
  "reference.md": reference,
  "examples.md": examples,
};

export function skillDir(project: boolean): string {
  return project
    ? path.resolve(".claude", "skills", "xo")
    : path.join(os.homedir(), ".claude", "skills", "xo");
}

export async function installSkill(dir: string): Promise<string[]> {
  await fs.ensureDir(dir);
  for (const [name, content] of Object.entries(SKILL_FILES)) {
    await fs.writeFile(path.join(dir, name), content);
  }
  return Object.keys(SKILL_FILES);
}
