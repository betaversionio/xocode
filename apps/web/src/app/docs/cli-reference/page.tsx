import type { Metadata } from "next";
import { TerminalBlock } from "@/components/code-block";
import { DocHeader, DocSection, DocTable, P } from "@/components/docs-ui";

export const metadata: Metadata = { title: "CLI Reference" };

export default function CliReferencePage() {
  return (
    <article className="max-w-3xl space-y-10">
      <DocHeader section="Tools" title="CLI Reference">
        Install with <code>npm install -g @betaversion/xo</code>. The binary is <code>xo</code>.
      </DocHeader>

      <DocSection title="Run a workflow">
        <TerminalBlock commands={["xo <source> [options]        # same as: xo use <source>"]} />
        <DocTable
          head={["Source", "Example"]}
          rows={[
            ["GitHub repo", "xo @github/me/generators"],
            ["Subfolder of a repo", "xo @github/me/generators/stripe"],
            ["Pinned tag or commit", "xo @github/me/generators/stripe@v1.2.0  (cached forever)"],
            ["Branch (default main)", "xo @github/me/generators/stripe#dev"],
            ["Local folder", "xo ./stripe, xo ../generators/stripe"],
            ["Linked name", "xo stripe  (see xo link)"],
          ]}
        />
        <DocTable
          head={["Option", ""]}
          rows={[
            ["-i, --input key=value", "answer an input up front (repeatable). Multiselect: -i features=auth,api"],
            ["-d, --dir <path>", "run in another directory (created if missing), e.g. to scaffold a new project"],
            ["--dry-run", "prompt for inputs and show what would change, without writing or running anything"],
            ["--fresh", "re-download GitHub sources even if they're cached"],
          ]}
        />
        <P>
          GitHub sources are downloaded as a tarball to <code>~/.xo/cache/github/</code>. Branches are
          re-downloaded on each run; pinned tags and commits are reused.
        </P>
      </DocSection>

      <DocSection title="Undo and history">
        <TerminalBlock commands={["xo undo        # revert the last run in this project", "xo undo --all  # revert every recorded run, newest first", "xo history     # time, status, workflow, files changed, source"]} />
        <P>
          Both accept <code>-d &lt;dir&gt;</code>. Undo deletes files the last run created and restores the ones it
          changed, including runs that failed partway. <code>run:</code> commands aren&apos;t tracked.
        </P>
      </DocSection>

      <DocSection title="Links">
        <P>A link is a short name for a source, for local development and generators you use often.</P>
        <TerminalBlock
          commands={[
            "xo link                                   # current folder, name from workflow.yaml",
            "xo link ../generators/stripe --as stripe  # a local folder",
            "xo link @github/me/generators/ui --as ui  # a GitHub source",
            "xo links",
            "xo unlink ui",
          ]}
        />
      </DocSection>

      <DocSection title="Other commands">
        <DocTable
          head={["Command", ""]}
          rows={[
            ["xo init [dir] [--name] [--description]", "scaffold a new generator (flags make it non-interactive)"],
            ["xo skill install [--project]", "install the agent skill for Claude Code"],
            ["xo skill print [file]", "print the agent skill for other agents"],
            ["xo cache list | clear [owner]", "inspect or delete downloaded repos"],
            ["xo config list | get | set | unset", "global settings"],
            ["xo self-update", "install the latest version from npm"],
          ]}
        />
      </DocSection>

      <DocSection title="Global settings">
        <P>
          Stored in <code>~/.xo/config.json</code>.
        </P>
        <DocTable
          head={["Key", ""]}
          rows={[
            ["githubToken", "token for private repos and higher rate limits. The XO_GITHUB_TOKEN env var takes precedence"],
            ["autoUpdate", "show a notice when a new version is out (checked once a day, default true)"],
          ]}
        />
      </DocSection>

      <DocSection title="Files xo uses">
        <DocTable
          head={["Path", ""]}
          rows={[
            ["<project>/.xo/state.json", "run history, used by undo, history, requires and conflicts"],
            ["<project>/.xo/snapshots/", "original file contents for undo"],
            ["<project>/.xo/.gitignore", "written on the first run, containing *, so .xo/ stays out of git. Change it to snapshots/ to share history with a team"],
            ["<project>/xo.config.yaml", "optional values you write yourself (.yml / .json also work), available as config.* in workflows. xo never writes it"],
            ["~/.xo/links.json", "links"],
            ["~/.xo/config.json", "global settings"],
            ["~/.xo/cache/github/", "downloaded repos"],
          ]}
        />
      </DocSection>
    </article>
  );
}
