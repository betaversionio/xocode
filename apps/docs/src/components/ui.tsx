import { useState, type ReactNode } from "react";
import { Check, Copy, Info, Lightbulb, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

/** Terminal-style code block with a copy button. */
export function Code({ children, title, lang = "bash" }: { children: string; title?: string; lang?: string }) {
  const [copied, setCopied] = useState(false);
  const code = children.replace(/^\n/, "").replace(/\n\s*$/, "");
  const copy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div className="group overflow-hidden rounded-xl border border-border bg-code">
      <div className="flex items-center justify-between border-b border-border px-3 py-1.5">
        <div className="flex items-center gap-2">
          <span className="h-3 w-1 -skew-x-12 rounded-[1px] bg-primary" />
          <span className="font-mono text-[11px] text-muted-foreground">{title ?? lang}</span>
        </div>
        <button
          type="button"
          onClick={copy}
          className="flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          aria-label="Copy code"
        >
          {copied ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto px-4 py-3 font-mono text-[13px] leading-6 text-foreground/90">
        <code>
          {lang === "bash"
            ? code.split("\n").map((line, i) => {
                const [cmd, ...rest] = line.split(/(?=\s+#\s)/);
                const isComment = line.trim().startsWith("#");
                return (
                  <div key={i}>
                    {isComment ? (
                      <span className="text-muted-foreground">{line}</span>
                    ) : (
                      <>
                        {line.trim() && <span className="mr-2 select-none text-primary">$</span>}
                        {cmd}
                        {rest.length > 0 && <span className="text-muted-foreground">{rest.join("")}</span>}
                      </>
                    )}
                  </div>
                );
              })
            : code}
        </code>
      </pre>
    </div>
  );
}

const CALLOUTS = {
  note: { icon: Info, label: "Note", tone: "border-sky-500/30 bg-sky-500/5 [&_.c-icon]:text-sky-500" },
  tip: { icon: Lightbulb, label: "Tip", tone: "border-primary/40 bg-primary/5 [&_.c-icon]:text-primary" },
  warning: { icon: TriangleAlert, label: "Heads up", tone: "border-red-500/30 bg-red-500/5 [&_.c-icon]:text-red-500" },
} as const;

export function Callout({ type = "note", title, children }: { type?: keyof typeof CALLOUTS; title?: string; children: ReactNode }) {
  const c = CALLOUTS[type];
  const Icon = c.icon;
  return (
    <div className={cn("flex gap-3 rounded-xl border-l-2 border px-4 py-3 text-sm leading-6", c.tone)}>
      <Icon size={17} className="c-icon mt-1 shrink-0" />
      <div className="min-w-0 [&>*+*]:mt-2">
        <div className="font-semibold text-foreground">{title ?? c.label}</div>
        <div className="text-foreground/80 [&>*+*]:mt-2">{children}</div>
      </div>
    </div>
  );
}
