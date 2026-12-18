import {
  Home,
  Calendar,
  Plus,
  Library,
  Drama,
  ListOrdered,
  DiagramFlowHorizontal,
  GraphStar,
  MapPin,
  Salad,
  GraduationCap,
  Speech,
  MoreHorizontal,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  key: string;
  label: string;
  icon: LucideIcon;
  href: string | null;
  kind: "route";
};

export const NAV_ITEMS: NavItem[] = [
  {
    key: "dashboard",
    label: "Dashboard",
    icon: Home,
    href: "/dashboard",
    kind: "route",
  },
  {
    key: "calendar",
    label: "Calendar",
    icon: Calendar,
    href: "/calendar",
    kind: "route",
  },
  {
    key: "capture",
    label: "Capture",
    icon: Plus,
    href: "/capture",
    kind: "route",
  },
  {
    key: "library",
    label: "Library",
    icon: Library,
    href: "/library",
    kind: "route",
  },
  {
    key: "habits",
    label: "Habits",
    icon: Salad,
    href: "/habits",
    kind: "route",
  },
  {
    key: "categories",
    label: "Roles",
    icon: Drama,
    href: "/categories",
    kind: "route",
  },
  {
    key: "queues",
    label: "Queues",
    icon: ListOrdered,
    href: "/queues",
    kind: "route",
  },
  {
    key: "graph",
    label: "Graph",
    icon: DiagramFlowHorizontal,
    href: "/graph",
    kind: "route",
  },
  {
    key: "mindmap",
    label: "Mindmap",
    icon: GraphStar,
    href: "/mindmap",
    kind: "route",
  },
  {
    key: "locations",
    label: "Locations",
    icon: MapPin,
    href: "/locations",
    kind: "route",
  },
  {
    key: "tutorials",
    label: "Tutorials",
    icon: GraduationCap,
    href: "/tutorials",
    kind: "route",
  },
  {
    key: "feedback",
    label: "Feedback",
    icon: Speech,
    href: "/feedback",
    kind: "route",
  },
];

// Full-bleed canvas surfaces. On mobile the shell hides its floating chrome
// here (tab bar, corner actions) and each page shows a back button instead,
// so the canvas keeps the vertical space.
const CANVAS_ROUTES = ["/graph", "/mindmap"];

// True when pathname is href itself or any route beneath it.
export function isPathWithin(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function isCanvasRoute(pathname: string): boolean {
  return CANVAS_ROUTES.some((href) => isPathWithin(pathname, href));
}

export type MobileTab = {
  key: string;
  label: string;
  icon: LucideIcon;
  href: string | null;
};

export const MOBILE_TABS: MobileTab[] = [
  { key: "dashboard", label: "Dashboard", icon: Home, href: "/dashboard" },
  { key: "library", label: "Library", icon: Library, href: "/library" },
  { key: "capture", label: "Capture", icon: Plus, href: null },
  { key: "calendar", label: "Calendar", icon: Calendar, href: "/calendar" },
  { key: "more", label: "More", icon: MoreHorizontal, href: null },
];
