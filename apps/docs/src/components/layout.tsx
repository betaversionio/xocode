import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link, NavLink, useLocation } from "react-router";
import { ArrowLeft, ArrowRight, Menu, Moon, Search, Sun, X } from "lucide-react";
import { GithubIcon } from "./github-icon";
import { Logo } from "./logo";
import { groupBySection, iconFor, usePages, type Heading, type PageMeta } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { SearchDialog } from "./search";

const GITHUB = "https://github.com/betaversionio/xocode";

/** Browser UI colour (mobile address bar), matching --background. */
export const THEME_COLOR = { dark: "#080808", light: "#ffffff" };

function ThemeToggle() {
  // Pages are rendered at build time (dark); the inline script in <head> may have switched to light.
  const [dark, setDark] = useState(true);
  useEffect(() => setDark(document.documentElement.classList.contains("dark")), []);
  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", next ? THEME_COLOR.dark : THEME_COLOR.light);
    try {
      localStorage.setItem("xo-docs-theme", next ? "dark" : "light");
    } catch {}
  };
  return (
    <button
      type="button"
      onClick={toggle}
      className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
    >
      {dark ? <Sun size={17} /> : <Moon size={17} />}
    </button>
  );
}

const NAV_LINKS = [
  { to: "/docs/introduction", label: "Docs", match: "/docs" },
  { to: "/docs/examples", label: "Examples", match: "/docs/examples" },
  { to: "/docs/cli", label: "CLI", match: "/docs/cli" },
  { to: "/docs/agents", label: "AI agents", match: "/docs/agents" },
];

/**
 * The top bar. `docs` (default) is a solid bar with a "Docs" badge; `home` floats transparent
 * over the hero and turns solid once the page scrolls, and adds a "Get started" button.
 * On screens without the sidebar, a menu button opens the docs drawer.
 */
export function TopBar({ variant = "docs" }: { variant?: "docs" | "home" }) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { pathname } = useLocation();
  const home = variant === "home";
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  useEffect(() => setMenuOpen(false), [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!home) return;
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [home]);

  const solid = !home || scrolled;

  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b transition-[background-color,border-color,backdrop-filter] duration-300",
        solid ? "border-border bg-background/80 backdrop-blur-md" : "border-transparent bg-transparent",
      )}
    >
      <div className={cn("relative mx-auto flex h-14 items-center gap-1.5 px-3 sm:gap-3 sm:px-4 md:px-6", home ? "max-w-6xl" : "max-w-[90rem]")}>
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          className={cn(
            "-ml-1 shrink-0 rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
            home ? "md:hidden" : "lg:hidden",
          )}
          aria-label="Open menu"
        >
          <Menu size={18} />
        </button>

        <Link to="/" className="group flex min-w-0 items-center gap-2">
          <Logo size={30} className="shrink-0 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110" />
          {home ? (
            <span className="hidden rounded-full border border-border px-2 py-0.5 font-mono text-[10px] text-muted-foreground min-[400px]:inline">
              v{__APP_VERSION__}
            </span>
          ) : (
            <span className="hidden rounded-md bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.2em] text-primary uppercase min-[400px]:inline">
              Docs
            </span>
          )}
        </Link>

        <nav className={cn("hidden items-center gap-1 text-sm md:flex", home ? "absolute left-1/2 -translate-x-1/2" : "ml-4")}>
          {NAV_LINKS.map((l) => {
            // "Docs" is active on any docs page except the ones with their own link.
            const active =
              l.match === "/docs"
                ? pathname.startsWith("/docs") && !NAV_LINKS.some((o) => o.match !== "/docs" && pathname.startsWith(o.match))
                : pathname.startsWith(l.match);
            return (
              <Link
                key={l.to}
                to={l.to}
                className={cn(
                  "group/nav relative rounded-md px-3 py-1.5 transition-colors",
                  active ? "font-semibold text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {l.label}
                <span
                  className={cn(
                    "absolute inset-x-3 -bottom-px h-0.5 origin-left -skew-x-12 rounded-full bg-primary transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
                    active ? "scale-x-100" : "scale-x-0 group-hover/nav:scale-x-100",
                  )}
                />
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-0.5 sm:gap-1.5">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className={cn(
              "flex h-9 w-9 items-center justify-center gap-2 rounded-lg border border-border bg-muted/40 text-sm whitespace-nowrap text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground",
              home ? "lg:w-48 lg:justify-start lg:px-3" : "sm:w-56 sm:justify-start sm:px-3",
            )}
            aria-label="Search docs"
          >
            <Search size={15} className="shrink-0" />
            <span className={cn("hidden", home ? "lg:inline" : "sm:inline")}>Search docs…</span>
            <kbd className={cn("ml-auto hidden rounded border border-border px-1.5 font-mono text-[10px]", home ? "lg:inline" : "sm:inline")}>⌘K</kbd>
          </button>
          <a
            href={GITHUB}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label="xo on GitHub"
          >
            <GithubIcon size={17} />
          </a>
          <ThemeToggle />
          {home && (
            <Link
              to="/docs/introduction"
              className="ml-1 hidden items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground shadow-[0_8px_24px_-12px_hsl(var(--primary)/0.9)] transition-transform hover:scale-[1.03] active:scale-[0.97] sm:flex"
            >
              Get started <ArrowRight size={14} />
            </Link>
          )}
        </div>
      </div>
      <SearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />
      <MobileDrawer open={menuOpen} onClose={closeMenu} />
    </header>
  );
}

/**
 * Sidebar links. The active highlight is one element that glides to the current page
 * (measured after hydration); until then the active link styles itself, so the prerendered
 * HTML already shows the right page. `stagger` fades the items in one by one (drawer).
 */
function SidebarNav({ onNavigate, stagger = false }: { onNavigate?: () => void; stagger?: boolean }) {
  const sections = groupBySection(usePages());
  const { pathname } = useLocation();
  const navRef = useRef<HTMLElement>(null);
  const [marker, setMarker] = useState<{ top: number; height: number } | null>(null);
  const [animate, setAnimate] = useState(false);

  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const measure = () => {
      const active = nav.querySelector<HTMLElement>('a[aria-current="page"]');
      // Hidden (e.g. the desktop sidebar on a phone): let the link highlight itself.
      if (!active || active.offsetHeight === 0) return setMarker(null);
      // Layout offsets (relative to the nav) ignore the drawer's slide-in transforms.
      let top = 0;
      for (let el: HTMLElement | null = active; el && el !== nav; el = el.offsetParent as HTMLElement | null) top += el.offsetTop;
      setMarker({ top, height: active.offsetHeight });
    };
    measure();
    // First placement jumps; later page changes glide.
    const id = requestAnimationFrame(() => setAnimate(true));
    const observer = new ResizeObserver(measure);
    observer.observe(nav);
    return () => {
      cancelAnimationFrame(id);
      observer.disconnect();
    };
  }, [pathname, sections.length]);

  let index = 0;
  return (
    <nav ref={navRef} className="relative space-y-6">
      {marker && (
        <div
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-x-0 top-0 rounded-md bg-primary/10 ring-1 ring-inset ring-primary/20",
            animate && "transition-[transform,height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
            stagger && "animate-[tl-fade_0.4s_ease-out_0.25s_both]",
          )}
          style={{ transform: `translateY(${marker.top}px)`, height: marker.height }}
        >
          <span className="absolute top-1/2 left-0 h-4 w-[3px] -translate-y-1/2 -skew-x-12 rounded-r-full bg-primary" />
        </div>
      )}
      {sections.map((section) => (
        <div key={section.title}>
          <div
            className={cn("mb-2 px-3 text-[10px] font-semibold tracking-[0.25em] text-muted-foreground uppercase", stagger && "animate-rise")}
            style={stagger ? { animationDelay: `${index * 18}ms` } : undefined}
          >
            {section.title}
          </div>
          <ul className="space-y-0.5">
            {section.pages.map((p) => {
              const Icon = iconFor(p.icon);
              const delay = ++index * 18;
              return (
                <li key={p.slug} className={stagger ? "animate-rise" : undefined} style={stagger ? { animationDelay: `${delay}ms` } : undefined}>
                  <NavLink
                    to={`/docs/${p.slug}`}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        "group/link relative flex items-center gap-2.5 rounded-md px-3 py-1.5 text-sm transition-colors duration-200",
                        isActive
                          ? cn(
                              "font-medium text-foreground",
                              // Before the glide marker is measured, the link highlights itself.
                              !marker &&
                                "bg-primary/10 ring-1 ring-inset ring-primary/20 before:absolute before:top-1/2 before:left-0 before:h-4 before:w-[3px] before:-translate-y-1/2 before:-skew-x-12 before:rounded-r-full before:bg-primary",
                            )
                          : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon
                          size={18}
                          className={cn(
                            "relative shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
                            isActive ? "scale-110" : "group-hover/link:scale-110 group-hover/link:-rotate-6",
                          )}
                        />
                        <span className="relative transition-transform duration-200 group-hover/link:translate-x-0.5">{p.title}</span>
                      </>
                    )}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** Mobile drawer: slides in from the left over a fading backdrop; Esc or the backdrop closes it. */
function MobileDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  // Portalled to <body> once hydrated: the header's backdrop-blur would trap a fixed overlay.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!mounted) return null;
  return createPortal(
    <div
      className={cn(
        "fixed inset-0 z-50 transition-[visibility] duration-300 lg:hidden",
        open ? "visible" : "pointer-events-none invisible",
      )}
      aria-hidden={!open}
      inert={!open}
    >
      <div
        className={cn("absolute inset-0 bg-black/50 backdrop-blur-sm transition-opacity duration-300", open ? "opacity-100" : "opacity-0")}
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Docs navigation"
        className={cn(
          "absolute inset-y-0 left-0 flex w-[min(20rem,85vw)] flex-col border-r border-border bg-background shadow-2xl transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
          <Link to="/" onClick={onClose} className="flex items-center gap-2">
            <Logo size={28} />
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-muted-foreground transition-transform duration-300 hover:rotate-90 hover:text-foreground"
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain p-4">
          {/* Remount on open so the items stagger in each time. */}
          {open && <SidebarNav onNavigate={onClose} stagger />}
        </div>
      </div>
    </div>,
    document.body,

  );
}

/** "On this page": the current page's h2 headings, highlighting the one in view. */
function Outline({ items }: { items: Heading[] }) {
  const [active, setActive] = useState<string>("");

  useEffect(() => {
    const heads = items.map((it) => document.getElementById(it.id)).filter((h): h is HTMLElement => !!h);
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-80px 0px -70% 0px" },
    );
    heads.forEach((h) => observer.observe(h));
    return () => observer.disconnect();
  }, [items]);

  if (items.length === 0) return null;
  return (
    <div className="text-sm">
      <div className="mb-3 text-[10px] font-semibold tracking-[0.25em] text-muted-foreground uppercase">On this page</div>
      <ul className="space-y-1 border-l border-border">
        {items.map((it) => (
          <li key={it.id}>
            <a
              href={`#${it.id}`}
              className={cn(
                "-ml-px block border-l-2 py-1 pl-3 transition-colors",
                active === it.id
                  ? "border-primary font-medium text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {it.text}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

function PrevNext({ prev, next }: { prev: PageMeta | null; next: PageMeta | null }) {
  return (
    <div className="mt-16 grid gap-3 border-t border-border pt-6 sm:grid-cols-2">
      {prev ? (
        <Link to={`/docs/${prev.slug}`} className="group rounded-xl border border-border p-4 transition-colors hover:border-primary/50">
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            <ArrowLeft size={13} /> Previous
          </div>
          <div className="mt-1 font-semibold group-hover:text-primary">{prev.title}</div>
        </Link>
      ) : (
        <span />
      )}
      {next && (
        <Link to={`/docs/${next.slug}`} className="group rounded-xl border border-border p-4 text-right transition-colors hover:border-primary/50">
          <div className="flex items-center justify-end gap-1 text-xs text-muted-foreground">
            Next <ArrowRight size={13} />
          </div>
          <div className="mt-1 font-semibold group-hover:text-primary">{next.title}</div>
        </Link>
      )}
    </div>
  );
}

/** Page header: section eyebrow, 3D icon tile, title and description. */
function DocHeader({ page }: { page: PageMeta }) {
  const Icon = iconFor(page.icon);
  return (
    <div className="relative mb-8 flex items-center gap-4 pb-6 animate-rise">
      <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-primary/10 ring-1 ring-inset ring-primary/20">
        <Icon size={36} />
      </div>
      <div className="min-w-0">
        <div className="mb-1.5 flex items-center gap-2 text-[10px] font-semibold tracking-[0.35em] text-primary uppercase">
          <span className="h-px w-6 bg-primary" />
          {page.section}
        </div>
        <h1 className="text-3xl leading-tight font-black tracking-tight">{page.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{page.description}</p>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-primary/60 via-border to-transparent" />
    </div>
  );
}

export function DocsLayout({
  page,
  prev,
  next,
  headings,
  children,
}: {
  page: PageMeta;
  prev: PageMeta | null;
  next: PageMeta | null;
  headings: Heading[];
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh">
      <TopBar />
      <div className="mx-auto flex max-w-[90rem] px-4 md:px-6">
        {/* Sidebar */}
        <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-64 shrink-0 overflow-y-auto py-8 pr-4 lg:block">
          <SidebarNav />
        </aside>

        {/* Content */}
        <main className="min-w-0 flex-1 py-10 lg:px-10">
          <article className="mx-auto max-w-3xl">
            <DocHeader page={page} />
            <div className="prose-docs">{children}</div>
            <PrevNext prev={prev} next={next} />
          </article>
        </main>

        {/* Outline */}
        <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-56 shrink-0 overflow-y-auto py-10 xl:block">
          <Outline items={headings} />
        </aside>
      </div>
    </div>
  );
}
