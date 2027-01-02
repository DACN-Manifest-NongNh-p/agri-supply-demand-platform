// The sections of a workspace, as the menu bar shows them.
import type { LucideIcon } from "lucide-react";

export type NavPage = {
  label: string;
  /** For the narrow menu at the bottom of a phone. */
  short?: string;
  to: string;
  icon: LucideIcon;
  /** One line under the name in the section's panel. */
  hint?: string;
  /** Active only on this exact path (the area's home). */
  end?: boolean;
  /** Things waiting for the user on this page. Shown inside a section's panel, never on the menu bar. */
  count?: number;
  /** Something is left to do on this page: a dot beside its name on the menu bar. */
  dot?: boolean;
  /** An area whose design numbers its menu bar: shown beside the name instead of the dot (not on a phone). */
  barCount?: number;
  /** Other path prefixes that belong to this page. */
  match?: string[];
};

/** The foot of a section's panel: a few figures and the next step. */
export type NavSummary = {
  stats?: { label: string; value: string | number; alert?: boolean }[];
  action?: { label: string; to: string };
};

export type NavGroup = {
  label: string;
  short?: string;
  icon: LucideIcon;
  summary?: NavSummary;
  pages: NavPage[];
  /** As on a page. A numbered section also shows that it opens. */
  barCount?: number;
};

/** A single page, or a section of pages shown in a panel. */
export type NavItem = NavPage | NavGroup;

export const isGroup = (item: NavItem): item is NavGroup => "pages" in item;

/**
 * `location` is the path with its query ("/a/b?x=1"). A page whose link has a query (a filtered list) is
 * current only when those parameters are set; a page without one matches on the path alone.
 */
export function onPage(location: string, page: NavPage) {
  const [path, query = ""] = location.split("?");
  const [target, targetQuery = ""] = page.to.split("#")[0].split("?");
  if (targetQuery) {
    const want = new URLSearchParams(targetQuery);
    const have = new URLSearchParams(query);
    if ([...want.entries()].some(([key, value]) => have.get(key) !== value)) return false;
  }
  if (page.end) return path === target;
  return [target, ...(page.match ?? [])].some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

export const isCurrent = (location: string, item: NavItem) => (isGroup(item) ? item.pages.some((page) => onPage(location, page)) : onPage(location, item));

/** Links for the footer: single pages, and the main page of each section. */
export const footerLinks = (nav: NavItem[]) => nav.map((item) => (isGroup(item) ? { label: item.label, to: item.pages[0].to } : { label: item.label, to: item.to }));
