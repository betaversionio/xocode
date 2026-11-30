import { Fragment, useState } from "react";
import { jsx, jsxs } from "react/jsx-runtime";
import { Link, useLoaderData } from "react-router";
import { toJsxRuntime } from "hast-util-to-jsx-runtime";
import { ArrowRight, Check, Copy } from "lucide-react";
import {
  DeveloperApi,
  DeveloperCloud,
  DeveloperCode,
  DeveloperDeploy,
  DeveloperProject,
  DeveloperTerminal,
  FilesArchive,
  StatesAllDone,
} from "@betaversion/icons-react";
import { TopBar } from "@/components/layout";
import { GithubIcon } from "@/components/github-icon";
import { Logo } from "@/components/logo";
import { Code } from "@/components/ui";
import { highlight, trimCode } from "@/lib/highlight.server";

const INSTALL = "npm i -g @betaversion/xo";
const GITHUB = "https://github.com/betaversionio/xocode";

const FEATURES = [
  { icon: DeveloperCloud, title: "Any GitHub repo", text: "Run a generator straight from GitHub. No registry, nothing to publish.", to: "/docs/cli" },
  { icon: DeveloperCode, title: "Plain YAML", text: "Inputs and steps in one workflow.yaml, with Handlebars templates.", to: "/docs/workflows" },
  { icon: StatesAllDone, title: "Undo anything", text: "Every write is snapshotted, so xo undo restores the project exactly.", to: "/docs/workflows#undo-and-re-running" },
  { icon: DeveloperDeploy, title: "Dry run", text: "See every file it would create or change before it touches anything.", to: "/docs/cli" },
  { icon: DeveloperProject, title: "Safe to re-run", text: "Edits are idempotent: running a generator twice changes nothing.", to: "/docs/actions" },
  { icon: DeveloperTerminal, title: "17 built-ins", text: "Copy, template, inject, JSON, env, imports, installs, detection.", to: "/docs/actions" },
  { icon: FilesArchive, title: "Real examples", text: "A tested pnpm + Turborepo monorepo with Next.js, NestJS and Prisma.", to: "/docs/examples" },
  { icon: DeveloperApi, title: "Agent-ready", text: "A Claude Code skill that teaches agents to run and write generators.", to: "/docs/agents" },
];

const WORKFLOW = `name: component
inputs:
  name: { prompt: Component name?, required: true }

steps:
  - uses: xo/template
    with:
      from: templates/component
      to: src/components/

  - uses: xo/append
    with:
      file: src/components/index.ts
      content: "export * from './{{ kebabCase inputs.name }}';"`;

const SNIPPETS = {
  quickstart: {
    title: "terminal",
    lang: "bash",
    code: `xo @github/betaversionio/xocode/examples/monorepo --dir my-app
cd my-app
xo @github/betaversionio/xocode/examples/next-app --dry-run   # preview
xo @github/betaversionio/xocode/examples/next-app             # apps/web
xo undo                                                       # roll it back`,
  },
  workflow: { title: "workflow.yaml", lang: "yaml", code: WORKFLOW },
  skill: {
    title: "terminal",
    lang: "bash",
    code: `xo skill install            # ~/.claude/skills/xo
xo skill print > SKILL.md   # for other agents`,
  },
};
type SnippetName = keyof typeof SNIPPETS;

/** Highlights the page's snippets at build time. */
export async function loader() {
  const entries = await Promise.all(
    Object.entries(SNIPPETS).map(async ([name, s]) => {
      const code = trimCode(s.code);
      return [name, { code, lines: await highlight(code, s.lang) }] as const;
    }),
  );
  return Object.fromEntries(entries) as Record<SnippetName, { code: string; lines: Awaited<ReturnType<typeof highlight>> }>;
}

function Snippet({ name }: { name: SnippetName }) {
  const { code, lines } = useLoaderData<typeof loader>()[name];
  const s = SNIPPETS[name];
  return (
    <Code code={code} title={s.title} lang={s.lang}>
      {toJsxRuntime({ type: "root", children: lines }, { Fragment, jsx, jsxs })}
    </Code>
  );
}

function CopyCommand({ command }: { command: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(command);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="group flex items-center gap-3 rounded-xl border border-border bg-card/80 px-4 py-3 font-mono text-sm backdrop-blur transition-colors hover:border-primary/50"
    >
      <span className="select-none text-primary">$</span>
      <span>{command}</span>
      {copied ? <Check size={15} className="text-emerald-500" /> : <Copy size={15} className="text-muted-foreground group-hover:text-foreground" />}
    </button>
  );
}

/** "GitHub ── files ── your project": a generator flowing into a project. */
function FlowDiagram() {
  return (
    <div className="flex w-full max-w-md items-center gap-3 px-2 sm:gap-4">
      <div className="flex size-14 items-center justify-center rounded-2xl border border-border bg-card/70 backdrop-blur">
        <DeveloperCloud size={34} />
      </div>
      <div className="relative h-2 flex-1">
        <div
          className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2"
          style={{
            backgroundImage: "repeating-linear-gradient(90deg, hsl(var(--primary) / 0.85) 0 12px, transparent 12px 24px)",
            animation: "tl-flow 0.6s linear infinite",
          }}
        />
        {[0, 0.6, 1.2].map((d) => (
          <span
            key={d}
            className="absolute top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary shadow-[0_0_10px_3px_hsl(var(--primary)/0.6)]"
            style={{ animation: `tl-travel 1.8s ease-in-out ${d}s infinite` }}
          />
        ))}
      </div>
      <div className="relative">
        <div className="absolute top-1/2 left-1/2">
          {[0, 1.2].map((d) => (
            <span
              key={d}
              className="absolute size-14 rounded-2xl border-2 border-primary"
              style={{ animation: `tl-ping 2.4s ease-out ${d}s infinite` }}
            />
          ))}
        </div>
        <div className="relative flex size-14 items-center justify-center rounded-2xl border border-primary/60 bg-card/70 backdrop-blur">
          <DeveloperProject size={34} />
        </div>
      </div>
    </div>
  );
}

export const meta = () => [
  { title: "xo · Generators you can undo" },
  {
    name: "description",
    content: "xo runs generator workflows from GitHub or local folders against your project, with dry runs, idempotent edits and undo.",
  },
  { property: "og:title", content: "xo · Generators you can undo" },
  { property: "og:type", content: "website" },
];

export default function Home() {
  return (
    <div className="min-h-dvh overflow-x-clip">
      <TopBar variant="home" />

      {/* Hero: pulled up under the transparent header so its glow fills the top of the page */}
      <section className="relative -mt-14 overflow-hidden pt-14">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(hsl(var(--foreground)/0.08)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_top,black,transparent_75%)]" />
        <div className="pointer-events-none absolute -top-40 left-1/2 h-[32rem] w-[52rem] -translate-x-1/2 rounded-full bg-primary/15 blur-3xl" />

        <div className="relative mx-auto max-w-6xl px-4 pt-16 pb-10 text-center md:px-6 md:pt-24">
          <div className="flex justify-center animate-rise">
            <FlowDiagram />
          </div>
          <div
            className="mt-10 flex items-center justify-center gap-2 text-[10px] font-semibold tracking-[0.25em] text-primary uppercase animate-rise sm:text-xs sm:tracking-[0.4em]"
            style={{ animationDelay: "80ms" }}
          >
            <span className="h-px w-5 shrink-0 bg-primary sm:w-8" /> Code generators <span className="h-px w-5 shrink-0 bg-primary sm:w-8" />
          </div>
          <h1
            className="mx-auto mt-4 max-w-4xl text-5xl leading-[0.95] font-black tracking-tight uppercase italic animate-rise md:text-7xl"
            style={{ animationDelay: "140ms" }}
          >
            Generators
            <br />
            <span className="bg-gradient-to-r from-blue-600 via-blue-500 to-sky-400 bg-clip-text text-transparent">you can undo.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base text-muted-foreground animate-rise md:text-lg" style={{ animationDelay: "200ms" }}>
            Run a workflow from any GitHub repo or local folder against your project. Preview it, run it twice safely, and roll it back
            with one command.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 animate-rise sm:flex-row" style={{ animationDelay: "260ms" }}>
            <CopyCommand command={INSTALL} />
            <Link
              to="/docs/introduction"
              className="flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground shadow-[0_10px_30px_-10px_hsl(var(--primary)/0.8)] transition-transform hover:scale-[1.02] active:scale-[0.98]"
            >
              Get started <ArrowRight size={16} />
            </Link>
            <a
              href={GITHUB}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 rounded-xl border border-border px-5 py-3 text-sm font-semibold transition-colors hover:border-primary/50"
            >
              <GithubIcon size={16} /> GitHub
            </a>
          </div>
          <p className="mt-3 font-mono text-xs text-muted-foreground">v{__APP_VERSION__} · MIT · Node.js 18+</p>

          <div className="relative mx-auto mt-14 max-w-3xl text-left animate-rise" style={{ animationDelay: "320ms" }}>
            <div className="absolute -inset-4 rounded-3xl bg-primary/10 blur-2xl" />
            <div className="relative">
              <Snippet name="quickstart" />
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-6xl scroll-mt-14 px-4 py-20 md:px-6">
        <div className="mb-10 text-center">
          <div className="text-xs font-semibold tracking-[0.35em] text-primary uppercase">Built for real projects</div>
          <h2 className="mt-2 text-3xl font-black tracking-tight md:text-4xl">Scaffold and extend, safely</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <Link
              key={f.title}
              to={f.to}
              className="group rounded-2xl border border-border bg-card p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-[0_14px_36px_-16px_hsl(var(--primary)/0.55)]"
            >
              <div className="flex size-12 items-center justify-center rounded-xl bg-primary/10 ring-1 ring-inset ring-primary/20">
                <f.icon size={32} />
              </div>
              <div className="mt-4 font-semibold">{f.title}</div>
              <p className="mt-1 text-sm text-muted-foreground">{f.text}</p>
              <div className="mt-3 flex items-center gap-1 text-xs font-semibold text-primary opacity-0 transition-opacity group-hover:opacity-100">
                Read more <ArrowRight size={12} />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* workflow.yaml */}
      <section className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] items-center gap-10 px-4 py-12 md:px-6 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <div className="text-xs font-semibold tracking-[0.35em] text-primary uppercase">One file</div>
          <h2 className="mt-2 text-3xl font-black tracking-tight">A generator is a folder</h2>
          <p className="mt-3 text-muted-foreground">
            A <code className="rounded bg-muted px-1 font-mono text-sm">workflow.yaml</code> with inputs and steps, next to the files it copies or
            renders. Push it to GitHub and anyone can run it with <code className="rounded bg-muted px-1 font-mono text-sm">xo @github/you/repo</code>.
          </p>
          <Link to="/docs/workflows" className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
            Writing generators <ArrowRight size={14} />
          </Link>
        </div>
        <div className="min-w-0 lg:col-span-3">
          <Snippet name="workflow" />
        </div>
      </section>

      {/* Agents */}
      <section className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] items-center gap-10 px-4 py-16 md:px-6 lg:grid-cols-5">
        <div className="lg:order-2 lg:col-span-2">
          <div className="text-xs font-semibold tracking-[0.35em] text-primary uppercase">For you and your agent</div>
          <h2 className="mt-2 text-3xl font-black tracking-tight">Teach your agent to use it</h2>
          <p className="mt-3 text-muted-foreground">
            One command installs a Claude Code skill: the schema, every built-in, and a test loop. Your agent applies a tested generator
            instead of improvising, and you can undo it.
          </p>
          <Link to="/docs/agents" className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
            AI agents <ArrowRight size={14} />
          </Link>
        </div>
        <div className="min-w-0 lg:order-1 lg:col-span-3">
          <Snippet name="skill" />
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-4 pb-20 md:px-6">
        <div className="relative overflow-hidden rounded-3xl border border-border bg-card px-6 py-12 text-center">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,hsl(var(--primary)/0.16),transparent_65%)]" />
          <h2 className="relative text-3xl font-black tracking-tight uppercase italic md:text-4xl">Ready in one command</h2>
          <div className="relative mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <CopyCommand command={INSTALL} />
            <Link to="/docs/installation" className="text-sm font-semibold text-primary hover:underline">
              Installation guide →
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-muted-foreground sm:flex-row md:px-6">
          <div className="flex items-center gap-2">
            <Logo size={22} />
            <span>· MIT License</span>
          </div>
          <div className="flex gap-4">
            <Link to="/docs/introduction" className="hover:text-foreground">
              Docs
            </Link>
            <a href="https://www.npmjs.com/package/@betaversion/xo" className="hover:text-foreground">
              npm
            </a>
            <a href={GITHUB} className="hover:text-foreground">
              GitHub
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
