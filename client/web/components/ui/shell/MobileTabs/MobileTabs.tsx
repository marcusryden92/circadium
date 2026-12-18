"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Settings, Moon, Sun, LogOut, Search, Sparkles } from "lucide-react";
import clsx from "clsx";
import { useSignOut } from "@/hooks/useSignOut";
import { useShellOverlayOpen } from "../_context/ShellOverlayContext";
import { useSearch } from "../_context/SearchContext";
import { useAssistant } from "../_context/AssistantContext";
import { useTheme } from "../../ThemeProvider";
import { BottomSheet } from "../../BottomSheet";
import {
  MOBILE_TABS,
  NAV_ITEMS,
  isCanvasRoute,
  isPathWithin,
} from "../nav";
import {
  itemLabel,
  tabBar,
  tab,
  tabActive,
  tabGlyph,
  tabUnderline,
  tabUnderlineActive,
  captureTabWrapper,
  captureButton,
  searchEndCap,
  assistantEndCap,
  sheetItem,
  sheetItemActive,
  sheetItemDanger,
  sheetItemIcon,
  sheetDivider,
} from "./MobileTabs.css";

// Desktop routes with no bottom-tab of their own — surfaced in the More sheet
// so the whole app is reachable below the tablet breakpoint.
const MORE_ROUTES = NAV_ITEMS.filter(
  (item) => item.href !== null && !MOBILE_TABS.some((t) => t.key === item.key),
);

export function MobileTabs() {
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const { dark, toggle } = useTheme();
  const { setOpen: setSearchOpen } = useSearch();
  const { openAssistant } = useAssistant();
  const overlayOpen = useShellOverlayOpen();
  const signOut = useSignOut();
  const [moreOpen, setMoreOpen] = useState(false);

  // A full-screen shell surface (AI assistant, WeekStructureModal) is open —
  // step the floating menu out of the way instead of floating over it. Canvas
  // routes trade the tab bar for an in-page back button (faux stack sheet).
  if (overlayOpen || isCanvasRoute(pathname)) return null;

  const goSettings = () => {
    setMoreOpen(false);
    router.push("/settings");
  };

  return (
    <>
      <nav className={tabBar} aria-label="Primary navigation">
        <button
          type="button"
          className={searchEndCap}
          onClick={() => setSearchOpen(true)}
          title="Search (Ctrl/Cmd+K)"
          aria-label="Search"
        >
          <Search size={18} strokeWidth={2} aria-hidden />
        </button>
        {MOBILE_TABS.map((item) => {
          const Icon = item.icon;
          if (item.key === "capture") {
            return (
              <div key={item.key} className={captureTabWrapper}>
                <button
                  type="button"
                  className={captureButton}
                  onClick={() => router.push("/capture")}
                  aria-label="Capture"
                >
                  <Icon size={36} strokeWidth={2.5} aria-hidden />
                </button>
              </div>
            );
          }
          if (item.key === "more") {
            const isActive = pathname.startsWith("/settings");
            return (
              <button
                key={item.key}
                type="button"
                className={clsx(tab, (isActive || moreOpen) && tabActive)}
                onClick={() => setMoreOpen(true)}
                aria-haspopup="menu"
                aria-expanded={moreOpen}
              >
                <span className={tabGlyph}>
                  <Icon size={20} strokeWidth={2} aria-hidden />
                  <span className={itemLabel}>{item.label}</span>
                </span>
                <span
                  aria-hidden
                  className={clsx(tabUnderline, isActive && tabUnderlineActive)}
                />
              </button>
            );
          }
          const isActive = item.href
            ? isPathWithin(pathname, item.href)
            : false;
          return (
            <Link
              key={item.key}
              href={item.href ?? "#"}
              className={clsx(tab, isActive && tabActive)}
              aria-current={isActive ? "page" : undefined}
            >
              <span className={tabGlyph}>
                <Icon size={20} strokeWidth={2} aria-hidden />
                <span className={itemLabel}>{item.label}</span>

                <span
                  aria-hidden
                  className={clsx(tabUnderline, isActive && tabUnderlineActive)}
                />
              </span>
            </Link>
          );
        })}
        <button
          type="button"
          className={assistantEndCap}
          onClick={() => openAssistant()}
          title="AI assistant (Ctrl/Cmd+I)"
          aria-label="AI assistant"
        >
          <Sparkles size={19} strokeWidth={2} aria-hidden />
        </button>
      </nav>

      <BottomSheet open={moreOpen} onOpenChange={setMoreOpen} title="More">
        {MORE_ROUTES.map((item) => {
          const Icon = item.icon;
          const href = item.href as string;
          const isActive = isPathWithin(pathname, href);
          return (
            <Link
              key={item.key}
              href={href}
              className={clsx(sheetItem, isActive && sheetItemActive)}
              aria-current={isActive ? "page" : undefined}
              onClick={() => setMoreOpen(false)}
            >
              <span className={sheetItemIcon}>
                <Icon size={18} strokeWidth={2} aria-hidden />
              </span>
              {item.label}
            </Link>
          );
        })}
        <hr className={sheetDivider} />
        <button type="button" className={sheetItem} onClick={goSettings}>
          <span className={sheetItemIcon}>
            <Settings size={18} strokeWidth={2} aria-hidden />
          </span>
          Settings
        </button>
        <button type="button" className={sheetItem} onClick={toggle}>
          <span className={sheetItemIcon}>
            {dark ? (
              <Sun size={18} strokeWidth={2} aria-hidden />
            ) : (
              <Moon size={18} strokeWidth={2} aria-hidden />
            )}
          </span>
          {dark ? "Light mode" : "Dark mode"}
        </button>
        <button
          type="button"
          className={`${sheetItem} ${sheetItemDanger}`}
          onClick={() => signOut()}
        >
          <span className={sheetItemIcon}>
            <LogOut size={18} strokeWidth={2} aria-hidden />
          </span>
          Sign out
        </button>
      </BottomSheet>
    </>
  );
}
