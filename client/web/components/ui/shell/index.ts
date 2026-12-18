export { AppShell } from "./AppShell";
export { Sidebar } from "./Sidebar";
export { MobileTabs } from "./MobileTabs";
export { CapturePalette } from "./CapturePalette";
export { CaptureProvider, useCapture } from "./_context/CaptureContext";
export { AssistantProvider, useAssistant } from "./_context/AssistantContext";
export type { AssistantScope } from "./_context/AssistantContext";
export { AiAccessProvider, useAiAccess } from "./_context/AiAccessContext";
export type { AiAccessStatus } from "./_context/AiAccessContext";
export { SearchPalette } from "./SearchPalette";
export { SearchProvider, useSearch } from "./_context/SearchContext";
export {
  ShellOverlayProvider,
  useShellOverlay,
  useShellOverlayOpen,
} from "./_context/ShellOverlayContext";
export { ShellPortalProvider, useShellPortalTarget } from "./_context/ShellPortalContext";
export { NavHistoryProvider, usePreviousPathname } from "./_context/NavHistoryContext";
export { NAV_ITEMS, MOBILE_TABS, isCanvasRoute } from "./nav";
export type { NavItem } from "./nav";
