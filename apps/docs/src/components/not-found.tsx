import { Link } from "react-router";
import { ArrowRight } from "lucide-react";
import { EssentialsHelp } from "@betaversion/icons-react";
import { TopBar } from "./layout";

export function NotFound() {
  return (
    <div className="min-h-dvh">
      <TopBar />
      <main className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center animate-rise">
        <div className="flex size-20 items-center justify-center rounded-3xl bg-primary/10 ring-1 ring-inset ring-primary/20">
          <EssentialsHelp size={52} />
        </div>
        <div className="mt-6 font-mono text-xs tracking-[0.35em] text-primary uppercase">404</div>
        <h1 className="mt-2 text-3xl font-black tracking-tight">This page doesn't exist</h1>
        <p className="mt-2 text-sm text-muted-foreground">It may have moved. Try the search, or start from the docs.</p>
        <Link
          to="/docs/introduction"
          className="mt-6 flex items-center gap-2 rounded-xl bg-primary text-primary-foreground shadow-[0_10px_30px_-12px_hsl(var(--primary)/0.8)] px-5 py-3 text-sm font-bold"
        >
          Go to the docs <ArrowRight size={16} />
        </Link>
      </main>
    </div>
  );
}
