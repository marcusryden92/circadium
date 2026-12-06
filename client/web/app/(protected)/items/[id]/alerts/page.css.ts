import { style } from "@vanilla-extract/css";
import {
  media,
  space,
  text,
  themeTransition,
  vars,
} from "@/lib/theme";

// Scrolls inside the height-locked tab frame on desktop; natural flow on
// mobile where the whole page scrolls instead.
export const root = style({
  paddingTop: space["3"],
  display: "flex",
  flexDirection: "column",
  gap: space["7"],
  flex: "1 1 0%",
  minHeight: 0,
  overflowY: "auto",
  scrollbarGutter: "stable",
  "@media": {
    [media.mobile]: {
      flex: "1 0 auto",
      minHeight: "auto",
      overflowY: "visible",
      scrollbarGutter: "auto",
    },
  },
});

export const engineHeader = style({
  padding: "0 0 14px",
  flexShrink: 0,
  marginTop: space["3.5"],
  marginBottom: space["3.5"],
  display: "flex",
  justifyContent: "space-between",
  gap: space["1"],
});

export const engineLastRun = style([
  text.microLabel,
  {
    color: vars.muted,
    fontVariantNumeric: "tabular-nums",
    transition: themeTransition,
  },
]);

export const engineSummary = style([
  text.label,
  {
    color: vars.inkSoft,
    transition: themeTransition,
  },
]);

export const engineList = style({
  display: "flex",
  flexDirection: "column",
  gap: space["2.5"],
  minHeight: 0,
  flex: 1,
  overflowY: "auto",
  paddingRight: space["1"],
});

export const emptyState = style([
  text.body,
  {
    color: vars.inkSoft,
    paddingTop: space["3"],
    paddingBottom: space["3"],
    transition: themeTransition,
  },
]);

// Divider-row toggle for the dismissed-messages section at the tail of the
// list; the dismissed cards render dimmed beneath it with a restore action.
export const engineDismissedToggle = style([
  text.microLabel,
  {
    alignSelf: "flex-start",
    marginTop: space["1"],
    padding: "4px 0",
    border: "none",
    background: "transparent",
    color: vars.muted,
    cursor: "pointer",
    transition: themeTransition,
    ":hover": {
      color: vars.inkSoft,
    },
  },
]);
