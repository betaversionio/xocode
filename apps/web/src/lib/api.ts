const API_BASE = `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001"}/api`;

// ─── Types ───────────────────────────────────────────────────────────────────

export interface GeneratorAuthor {
  id: string;
  name: string | null;
  githubUrl: string | null;
}

export interface Generator {
  id: string;
  name: string;
  type: "Project" | "Feature";
  githubUrl: string;
  description: string | null;
  tags: string[];
  downloads: number;
  authorId: string;
  author: GeneratorAuthor;
  createdAt: string;
  updatedAt: string;
}

export interface GeneratorList {
  data: Generator[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// ─── Generator endpoints ──────────────────────────────────────────────────────

export async function listGenerators(params: {
  page?: number;
  limit?: number;
  search?: string;
  order?: "asc" | "desc";
} = {}): Promise<GeneratorList> {
  const url = new URL(`${API_BASE}/generators`);
  if (params.page)   url.searchParams.set("page",  String(params.page));
  if (params.limit)  url.searchParams.set("limit", String(params.limit));
  if (params.search) url.searchParams.set("search", params.search);
  if (params.order)  url.searchParams.set("order",  params.order);

  const res = await fetch(url.toString(), { next: { revalidate: 30 } });
  if (!res.ok) throw new Error("Failed to fetch generators");
  return res.json() as Promise<GeneratorList>;
}

export async function getGenerator(name: string): Promise<Generator> {
  const res = await fetch(`${API_BASE}/generators/${name}`, {
    next: { revalidate: 60 },
  });
  if (res.status === 404) throw new Error(`Generator "${name}" not found`);
  if (!res.ok) throw new Error("Failed to fetch generator");
  return res.json() as Promise<Generator>;
}

// ─── GitHub helpers ───────────────────────────────────────────────────────────

export interface GithubLocation {
  owner: string;
  repo: string;
  branch?: string; // from .../tree/<branch>/...
  path?: string;   // subfolder after the branch
}

/** https://github.com/o/r, https://github.com/o/r.git, https://github.com/o/r/tree/<branch>/<path> */
export function parseGithubUrl(githubUrl: string): GithubLocation | null {
  try {
    const parts = new URL(githubUrl).pathname.split("/").filter(Boolean);
    const [owner, rawRepo, kind, branch, ...rest] = parts;
    if (!owner || !rawRepo) return null;
    const repo = rawRepo.replace(/\.git$/, "");
    if ((kind === "tree" || kind === "blob") && branch) {
      return { owner, repo, branch, path: rest.join("/") || undefined };
    }
    return { owner, repo };
  } catch {
    return null;
  }
}

/** The xo source for a GitHub URL: @github/owner/repo[/path][#branch]. */
export function githubSource(githubUrl: string): string | null {
  const loc = parseGithubUrl(githubUrl);
  if (!loc) return null;
  const sub = loc.path ? `/${loc.path}` : "";
  const branch = loc.branch && loc.branch !== "main" ? `#${loc.branch}` : "";
  return `@github/${loc.owner}/${loc.repo}${sub}${branch}`;
}

async function fetchRaw(githubUrl: string, file: string): Promise<string | null> {
  const loc = parseGithubUrl(githubUrl);
  if (!loc) return null;
  const dir = loc.path ? `${loc.path}/` : "";
  try {
    const url = `https://raw.githubusercontent.com/${loc.owner}/${loc.repo}/${loc.branch ?? "HEAD"}/${dir}${file}`;
    const res = await fetch(url, { next: { revalidate: 3600 } });
    return res.ok ? res.text() : null;
  } catch {
    return null;
  }
}

export function fetchGithubReadme(githubUrl: string): Promise<string | null> {
  return fetchRaw(githubUrl, "README.md");
}

/** The parts of a generator's workflow.yaml the detail page shows. */
export interface WorkflowSummary {
  name?: string;
  requires?: string[];
  conflicts?: string[];
}

export async function fetchWorkflow(githubUrl: string): Promise<WorkflowSummary | null> {
  const text = (await fetchRaw(githubUrl, "workflow.yaml")) ?? (await fetchRaw(githubUrl, "workflow.yml"));
  if (!text) return null;
  try {
    const { parse } = await import("yaml");
    const wf = parse(text) as WorkflowSummary | null;
    return wf && typeof wf === "object" ? wf : null;
  } catch {
    return null;
  }
}
