import { Badge } from "@/components/ui/badge";
import { CodeBlock } from "@/components/code-block";

export function DocHeader({ section, title, children }: { section: string; title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 text-sm font-medium text-primary">{section}</p>
      <h1 className="mb-3 text-3xl font-bold">{title}</h1>
      <p className="text-base leading-relaxed text-muted-foreground">{children}</p>
    </div>
  );
}

export function DocSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <h2 className="text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export function P({ children }: { children: React.ReactNode }) {
  return <p className="text-sm leading-relaxed text-muted-foreground">{children}</p>;
}

/** Simple table. The first column is rendered as monospace code. */
export function DocTable({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full text-sm">
        <thead className="border-b border-border bg-muted/50">
          <tr>
            {head.map((h) => (
              <th key={h} className="px-3 py-2 text-left text-xs font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((row, i) => (
            <tr key={i} className="hover:bg-muted/30">
              {row.map((cell, j) => (
                <td
                  key={j}
                  className={
                    j === 0
                      ? "whitespace-nowrap px-3 py-2 align-top font-mono text-xs text-primary"
                      : "px-3 py-2 align-top text-xs leading-relaxed text-muted-foreground"
                  }
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ActionCard({
  name,
  args,
  children,
  example,
}: {
  name: string;
  args?: string;
  children: React.ReactNode;
  example?: string;
}) {
  return (
    <div className="space-y-3 rounded-xl border border-border p-5">
      <div className="flex flex-wrap items-center gap-3">
        <Badge variant="secondary" className="rounded-md px-2.5 py-1 font-mono text-sm font-semibold text-primary">
          {name}
        </Badge>
        {args && <code className="text-xs text-muted-foreground">{args}</code>}
      </div>
      <p className="text-sm leading-relaxed text-muted-foreground">{children}</p>
      {example && <CodeBlock code={example} lang="yaml" />}
    </div>
  );
}
