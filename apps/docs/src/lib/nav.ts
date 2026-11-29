import type { ComponentType } from "react";
import { useRouteLoaderData } from "react-router";
import {
  DeveloperApi,
  DeveloperAnalytics,
  DeveloperCloud,
  DeveloperCode,
  DeveloperDeploy,
  DeveloperDocs,
  DeveloperProject,
  DeveloperServer,
  DeveloperTerminal,
  DevicesDesktop,
  DevicesLaptop,
  DevicesRouter,
  EssentialsDashboard,
  EssentialsHelp,
  EssentialsKey,
  EssentialsSettings,
  FilesArchive,
  StatesAllDone,
} from "@betaversion/icons-react";
import type { PageMeta } from "./docs.server";

export type { PageMeta, Heading } from "./docs.server";

type Icon = ComponentType<{ size?: number; className?: string }>;

/** Icons a page can name in its frontmatter (`icon: DeveloperDocs`). Add new ones here. */
const ICONS: Record<string, Icon> = {
  DeveloperApi,
  DeveloperAnalytics,
  DeveloperCloud,
  DeveloperCode,
  DeveloperDeploy,
  DeveloperDocs,
  DeveloperProject,
  DeveloperServer,
  DeveloperTerminal,
  DevicesDesktop,
  DevicesLaptop,
  DevicesRouter,
  EssentialsDashboard,
  EssentialsHelp,
  EssentialsKey,
  EssentialsSettings,
  FilesArchive,
  StatesAllDone,
};

export function iconFor(name: string): Icon {
  return ICONS[name] ?? DeveloperDocs;
}

/** Every page in sidebar order (loaded once by the root route). */
export function usePages(): PageMeta[] {
  return (useRouteLoaderData("root") as { pages: PageMeta[] } | undefined)?.pages ?? [];
}

export function groupBySection(pages: PageMeta[]) {
  const sections: { title: string; pages: PageMeta[] }[] = [];
  for (const p of pages) {
    const last = sections[sections.length - 1];
    if (last?.title === p.section) last.pages.push(p);
    else sections.push({ title: p.section, pages: [p] });
  }
  return sections;
}
