import { Factory, FileText, History, Inbox, Layers, Package, SlidersHorizontal, Upload, Users, type LucideIcon } from "lucide-react";

export type PageKey = "tasks" | "products" | "batches" | "suppliers" | "documents" | "imports" | "users" | "audit" | "settings";

export interface NavItem {
  key: PageKey;
  href: `/${PageKey}`;
  icon: LucideIcon;
}

export interface NavGroup {
  /** Translation key under nav.groups; the first group has no title (design G). */
  title?: "passport" | "supplyChain" | "admin";
  items: NavItem[];
}

const item = (key: PageKey, icon: LucideIcon): NavItem => ({ key, href: `/${key}`, icon });

/** The pages of design G; the tasks item shows the open task count (TasksBadge, v0.4 48a). */
const PAGES: NavGroup[] = [
  { items: [item("tasks", Inbox)] },
  { title: "passport", items: [item("products", Package), item("batches", Layers)] },
  { title: "supplyChain", items: [item("suppliers", Factory), item("documents", FileText), item("imports", Upload)] },
  { title: "admin", items: [item("users", Users), item("audit", History), item("settings", SlidersHorizontal)] },
];

/**
 * Still design G's empty frame: the company-wide document list and the settings are not built yet (a step's
 * documents are in its panel). Out of the menu until they are; the address still opens the frame.
 */
export const UNFINISHED_PAGES: readonly PageKey[] = ["documents", "settings"];

/** The menu: the pages that are built. */
export const NAV: NavGroup[] = PAGES.map((group) => ({
  ...group,
  items: group.items.filter((i) => !UNFINISHED_PAGES.includes(i.key)),
}));

export const PAGE_KEYS: PageKey[] = PAGES.flatMap((group) => group.items.map((i) => i.key));

export function pageKeyFromPath(pathname: string): PageKey | undefined {
  const first = pathname.split("/")[1];
  return PAGE_KEYS.find((key) => key === first);
}

/** Pages whose header also shows "İçe aktar" (the rest only their primary action). */
export const PAGES_WITH_IMPORT: readonly PageKey[] = ["products", "batches"];

/** Pages without header or empty-state buttons (tasks: nothing to act on until M4). */
export const PAGES_WITHOUT_ACTIONS: readonly PageKey[] = ["tasks"];
