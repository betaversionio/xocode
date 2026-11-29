import type { ReactNode } from "react";
import { Links, Meta, Outlet, Scripts, ScrollRestoration } from "react-router";
import { pages } from "@/lib/docs.server";
import { NotFound } from "@/components/not-found";
import { THEME_COLOR } from "@/components/layout";
import "./index.css";

/** Runs at build time: the page list for the sidebar and search, embedded in every page. */
export function loader() {
  return { pages };
}

const BASE = import.meta.env.BASE_URL;

// Applies the saved theme before first paint (dark by default).
const THEME_SCRIPT = `try{if(localStorage.getItem("xo-docs-theme")==="light"){document.documentElement.classList.remove("dark");document.querySelector('meta[name="theme-color"]').setAttribute("content","${THEME_COLOR.light}")}}catch(e){}`;

export function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <meta charSet="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
        {/* Lets the mobile browser bar blend into the page (updated by the theme toggle). */}
        <meta name="theme-color" content={THEME_COLOR.dark} />
        <meta name="color-scheme" content="dark light" />
        <link rel="icon" href={`${BASE}favicon.ico`} sizes="any" />
        <link rel="icon" type="image/png" sizes="32x32" href={`${BASE}favicon-32x32.png`} />
        <link rel="apple-touch-icon" href={`${BASE}apple-touch-icon.png`} />
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function Root() {
  return <Outlet />;
}

/** Unknown /docs/<slug> paths land here (GitHub Pages serves 404.html, which then routes). */
export function ErrorBoundary() {
  return <NotFound />;
}
