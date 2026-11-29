import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router";
import { CornerDownLeft, Search } from "lucide-react";
import { iconFor, usePages } from "@/lib/nav";
import { cn } from "@/lib/utils";

/** ⌘K search over page titles, descriptions and keywords. */
export function SearchDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const navigate = useNavigate();
  const allPages = usePages();
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allPages;
    const words = q.split(/\s+/);
    return allPages
      .map((p) => {
        const hay = `${p.title} ${p.description} ${p.keywords ?? ""} ${p.section}`.toLowerCase();
        const title = p.title.toLowerCase();
        if (!words.every((w) => hay.includes(w))) return null;
        const score = (title.startsWith(q) ? 3 : 0) + (title.includes(q) ? 2 : 0) + 1;
        return { p, score };
      })
      .filter((r): r is { p: (typeof allPages)[number]; score: number } => r !== null)
      .sort((a, b) => b.score - a.score)
      .map((r) => r.p);
  }, [query, allPages]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setIndex(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);
  useEffect(() => setIndex(0), [query]);

  if (!open) return null;

  const go = (slug: string) => {
    onClose();
    navigate(`/docs/${slug}`);
  };

  // Portalled to <body>: the sticky top bar's backdrop-blur would otherwise trap this
  // fixed overlay inside the 56px header.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-border bg-background shadow-2xl animate-rise">
        <div className="flex items-center gap-3 border-b border-border px-4">
          <Search size={17} className="text-muted-foreground" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setIndex((i) => Math.min(results.length - 1, i + 1));
              }
              if (e.key === "ArrowUp") {
                e.preventDefault();
                setIndex((i) => Math.max(0, i - 1));
              }
              if (e.key === "Enter" && results[index]) go(results[index].slug);
            }}
            placeholder="Search the docs…"
            autoFocus
            className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          <kbd className="rounded border border-border px-1.5 font-mono text-[10px] text-muted-foreground">Esc</kbd>
        </div>
        <ul className="max-h-[50vh] overflow-y-auto p-2">
          {results.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted-foreground">No pages match “{query}”.</li>}
          {results.map((p, i) => {
            const Icon = iconFor(p.icon);
            return (
            <li key={p.slug}>
              <button
                type="button"
                onMouseEnter={() => setIndex(i)}
                onClick={() => go(p.slug)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left",
                  i === index ? "bg-primary/10" : "hover:bg-muted",
                )}
              >
                <Icon size={22} className="shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{p.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">{p.description}</span>
                </span>
                {i === index && <CornerDownLeft size={14} className="shrink-0 text-primary" />}
              </button>
            </li>
            );
          })}
        </ul>
      </div>
    </div>,
    document.body,
  );
}
