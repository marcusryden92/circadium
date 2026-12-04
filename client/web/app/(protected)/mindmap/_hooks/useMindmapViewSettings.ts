import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useViewStatePersistence } from "@/hooks/useViewStatePersistence";
import {
  MINDMAP_LAYOUT_DEFAULTS,
  type MindmapLayoutOptions,
} from "../_lib/mindmapModel";

const DEFAULT_ZOOM = 46;

export function useMindmapViewSettings(userId: string | undefined) {
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  const [showCompleted, setShowCompleted] = useState(false);
  const [hideEmpty, setHideEmpty] = useState(false);
  const [showLeaves, setShowLeaves] = useState(false);
  const [layoutOptions, setLayoutOptions] = useState<MindmapLayoutOptions>(
    MINDMAP_LAYOUT_DEFAULTS,
  );
  // Legacy localStorage layout blob: read once as the pre-DB seed (the DB
  // view state below overrides it when present, and now owns all saves).
  const storageKey = userId ? `circadium.mindmap.layout.${userId}` : null;
  const settingsLoadedRef = useRef(false);
  useEffect(() => {
    if (settingsLoadedRef.current || !storageKey) return;
    settingsLoadedRef.current = true;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<MindmapLayoutOptions>;
        setLayoutOptions({ ...MINDMAP_LAYOUT_DEFAULTS, ...parsed });
      }
    } catch {
      // ignore malformed stored settings
    }
  }, [storageKey]);

  // Zoom is deliberately not persisted: the canvas re-fits on mount and on
  // layout-mode switches, so a restored zoom would just be yanked away.
  const viewSnapshot = useMemo(
    () =>
      JSON.stringify({ showCompleted, hideEmpty, showLeaves, layoutOptions }),
    [showCompleted, hideEmpty, showLeaves, layoutOptions],
  );
  useViewStatePersistence("mindmap", viewSnapshot, (raw) => {
    try {
      const saved = JSON.parse(raw) as Record<string, unknown>;
      if (typeof saved.showCompleted === "boolean")
        setShowCompleted(saved.showCompleted);
      if (typeof saved.hideEmpty === "boolean") setHideEmpty(saved.hideEmpty);
      if (typeof saved.showLeaves === "boolean")
        setShowLeaves(saved.showLeaves);
      if (saved.layoutOptions && typeof saved.layoutOptions === "object") {
        setLayoutOptions({
          ...MINDMAP_LAYOUT_DEFAULTS,
          ...(saved.layoutOptions as Partial<MindmapLayoutOptions>),
        });
      }
    } catch {
      // Malformed blob: keep defaults.
    }
  });

  const resetView = () => {
    setZoom(DEFAULT_ZOOM);
    setShowCompleted(false);
    setHideEmpty(false);
    setShowLeaves(false);
    setLayoutOptions(MINDMAP_LAYOUT_DEFAULTS);
    if (storageKey) {
      try {
        localStorage.removeItem(storageKey);
      } catch {
        // ignore privacy-mode failures
      }
    }
  };

  const patchLayoutOptions = useCallback((patch: Partial<MindmapLayoutOptions>) => {
    setLayoutOptions((prev) => ({ ...prev, ...patch }));
  }, []);

  return {
    zoom,
    setZoom,
    showCompleted,
    setShowCompleted,
    hideEmpty,
    setHideEmpty,
    showLeaves,
    setShowLeaves,
    layoutOptions,
    patchLayoutOptions,
    resetView,
  };
}
