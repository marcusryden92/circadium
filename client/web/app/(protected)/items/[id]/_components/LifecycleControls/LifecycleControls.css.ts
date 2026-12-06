import { style } from "@vanilla-extract/css";
import { vars } from "@/lib/theme/tokens.css";
import { space } from "@/lib/theme/scales";
import { caption, text } from "@/lib/theme/typography.css";

export const controls = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "flex-end",
  gap: space["2"],
});

export const stateBlock = style({
  display: "flex",
  alignItems: "baseline",
  gap: space["2"],
  minWidth: 0,
});

export const stateDetail = style([
  caption,
  {
    color: vars.muted,
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
    maxWidth: 280,
  },
]);

export const parentLink = style([
  caption,
  {
    color: vars.ink,
    textDecoration: "underline",
    textUnderlineOffset: 2,
  },
]);

export const reminderPanel = style({
  width: 220,
  padding: space["3"],
  display: "flex",
  flexDirection: "column",
  gap: space["1"],
});

export const reminderHeading = style([
  text.microLabel,
  {
    color: vars.muted,
    textTransform: "uppercase",
    letterSpacing: "0.05em",
    fontWeight: 600,
    marginBottom: space["1"],
  },
]);

export const reminderOption = style({
  justifyContent: "flex-start",
  width: "100%",
});

export const pickRow = style({
  paddingLeft: space["3"],
  minHeight: 30,
  display: "flex",
  alignItems: "center",
});

// The main button keeps one footprint whichever action it carries (Ready,
// Pause, Resume, Restore), so the header does not shift between states.
export const MAIN_ACTION_MIN_WIDTH = 124;

export const mainAction = style({
  minWidth: MAIN_ACTION_MIN_WIDTH,
  justifyContent: "center",
});

export const menuPanel = style({
  width: 180,
  padding: space["2"],
  display: "flex",
  flexDirection: "column",
  gap: space["1"],
});

export const menuOption = style({
  justifyContent: "flex-start",
  width: "100%",
});

export const menuDanger = style({
  color: vars.status.error,
});

// The bell and the ellipsis: a bare grey icon, no fill or outline at rest,
// in one footprint as tall as the main button beside them (stretched to the
// row), so the two read as a pair and the main button stays the one accent.
export const iconAction = style({
  alignSelf: "stretch",
  width: 30,
  flexShrink: 0,
  padding: 0,
  justifyContent: "center",
  color: vars.muted,
  // Each icon floats in the middle of its footprint, so the visible gap to
  // its neighbour is the row gap plus that inset: once after the main button,
  // twice between two icons. The margins bring both to the same 18px.
  marginLeft: space["1"],
  selectors: {
    "& + &": { marginLeft: -space["0.5"] },
    // Both open a popover anchored to them. The button's press scale is
    // still easing back when the popover measures its anchor, so the popover
    // would land a fraction off and then follow the button to its place.
    "&:active": { transform: "none" },
  },
});
