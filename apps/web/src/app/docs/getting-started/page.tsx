import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { TerminalBlock, CodeBlock } from "@/components/code-block";
import { Callout } from "@/components/callout";
import { DocHeader, DocSection, P } from "@/components/docs-ui";

export const metadata: Metadata = { title: "Getting Started" };

export default function GettingStartedPage() {
  return (
    <article className="max-w-3xl space-y-10">
      <DocHeader section="Overview" title="Getting Started">
        xo runs generator workflows from GitHub repos or local folders against your project. There's
        one command, <code>xo &lt;source&gt;</code>, whether the generator scaffolds a new project or adds a
        feature to an existing one. Every change it makes can be undone.
      </DocHeader>

      <DocSection title="1. Install">
        <TerminalBlock commands={["npm install -g @betaversion/xo"]} />
        <Callout variant="info">Requires Node.js 20 or higher. The binary is <code>xo</code>.</Callout>
      </DocSection>

      <DocSection title="2. Run a generator">
        <P>
          Point <code>xo</code> at a GitHub repo (or a subfolder of one). Nothing to register or install first.
        </P>
        <TerminalBlock
          commands={[
            "xo @github/me/generators/stripe",
            "xo @github/me/generators/stripe@v1.2.0   # pinned tag, cached forever",
            "xo ./my-generator                        # local folder",
          ]}
        />
        <P>xo will:</P>
        <ol className="ml-5 list-decimal space-y-1.5 text-sm text-muted-foreground">
          <li>Download the repo (as a tarball, cached in <code>~/.xo/cache</code>)</li>
          <li>Check the generator&apos;s <code>detects</code>, <code>requires</code> and <code>conflicts</code> rules</li>
          <li>Ask for any <code>inputs</code> you didn&apos;t pass with <code>-i</code></li>
          <li>Run the steps, snapshotting every file before it changes</li>
        </ol>
      </DocSection>

      <DocSection title="3. Scaffold a new project">
        <P>
          Use <code>--dir</code> to run a generator in another folder. It&apos;s created if missing.
        </P>
        <TerminalBlock commands={["xo @github/me/next-app --dir my-app -i appName='My App'"]} />
      </DocSection>

      <DocSection title="4. Preview with --dry-run">
        <P>
          <code>--dry-run</code> asks for inputs and prints what would change, without writing files or
          running commands.
        </P>
        <TerminalBlock commands={["xo @github/me/generators/stripe --dry-run"]} />
        <CodeBlock
          lang="output"
          code={`xo @github/me/generators/stripe  (dry run)

  ▸ xo/detect-pm
      → "pnpm"
  ▸ xo/install-pkg
      $ pnpm add stripe  (dry run)
  ▸ xo/template
      + app/api/stripe/route.ts  (dry run)
  ▸ xo/env
      ~ .env  (dry run)

Dry run — nothing was written.`}
        />
      </DocSection>

      <DocSection title="5. History and undo">
        <TerminalBlock commands={["xo history", "xo undo"]} />
        <P>
          <code>xo undo</code> deletes files the last run created and restores the ones it changed. If a
          run fails partway, its changes are still recorded, so <code>xo undo</code> cleans them up.
        </P>
        <Callout variant="tip">
          <code>.xo/</code> stays out of git by default (xo writes <code>.xo/.gitignore</code> with <code>*</code>). To
          share run history so <code>requires</code> and <code>conflicts</code> work for your whole team, change it to{" "}
          <code>snapshots/</code> and commit <code>.xo/state.json</code>.
        </Callout>
      </DocSection>

      <DocSection title="6. Short names">
        <TerminalBlock
          commands={["xo link @github/me/generators/ui --as ui", "xo ui -i component=button"]}
        />
      </DocSection>

      <section className="space-y-4 rounded-xl border border-border bg-card p-6">
        <h2 className="text-lg font-semibold">What&apos;s next?</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            { title: "Create a generator", desc: "Layout, xo init, testing locally, publishing", href: "/docs/creating-generators" },
            { title: "Workflow reference", desc: "workflow.yaml: inputs, steps, expressions, undo", href: "/docs/workflows" },
            { title: "Actions reference", desc: "All xo/* built-ins and custom actions", href: "/docs/actions" },
            { title: "CLI reference", desc: "Sources, options, links, config and files", href: "/docs/cli-reference" },
          ].map((item) => (
            <Card key={item.href} className="transition-shadow hover:shadow-md">
              <CardHeader className="p-4 pb-2">
                <CardTitle className="flex items-center gap-1.5 text-sm">
                  <Link href={item.href} className="hover:text-primary">
                    {item.title}
                  </Link>
                  <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-4 pt-0">
                <CardDescription className="text-xs">{item.desc}</CardDescription>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </article>
  );
}
