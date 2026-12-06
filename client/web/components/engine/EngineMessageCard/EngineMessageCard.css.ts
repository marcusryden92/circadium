import { style } from "@vanilla-extract/css";
import {
  iconBtn,
  radii,
  space,
  statusTag,
  text,
  themeTransition,
  vars,
} from "@/lib/theme";

export const engineCardDismissed = style({
  opacity: 0.55,
});

export const engineCard = style({
  position: "relative",
  padding: "10px 12px",
  borderRadius: radii["sm+2"],
  border: `1px solid ${vars.rule}`,
  background: "transparent",
  transition: themeTransition,
});

// Whole-card link overlay when the payload references a planner. Sits under
// the dismiss button so a click on × doesn't accidentally navigate.
export const engineCardLink = style({
  position: "absolute",
  inset: 0,
  borderRadius: "inherit",
  color: "transparent",
  textDecoration: "none",
  cursor: "pointer",
  zIndex: 0,
  ":focus-visible": {
    outline: `2px solid ${vars.accent.primary}`,
    outlineOffset: 2,
  },
});

// Card content sits above the link overlay so text remains selectable and
// the dismiss button remains clickable.
export const engineCardContent = style({
  position: "relative",
  zIndex: 1,
  pointerEvents: "none",
});

// `pointer-events: auto` restores clickability against the parent's
// disabled events set on engineCardContent.
const engineCardActionBtn = style([
  iconBtn({ size: "sm" }),
  {
    position: "absolute",
    top: 6,
    zIndex: 2,
    pointerEvents: "auto",
    opacity: 0.65,
    ":hover": {
      opacity: 1,
    },
    ":focus-visible": {
      outline: `2px solid ${vars.accent.primary}`,
      outlineOffset: 1,
    },
  },
]);

export const engineDismissBtn = style([engineCardActionBtn, { right: 6 }]);

export const engineGoToBtn = style([engineCardActionBtn, { right: 32 }]);

// Badge-only header row. The title sits on its own line below (engineCardTitle)
// so the badge shares this row with the absolute-positioned action buttons.
export const engineCardHead = style({
  display: "flex",
  alignItems: "center",
  gap: space["2"],
  minHeight: 22,
  // Keep the badge clear of the dismiss/go-to buttons in the top-right corner.
  paddingRight: space["12"],
});

export const engineTag = style([
  statusTag,
  {
    padding: "2px 8px",
    borderRadius: radii.pill,
    color: vars.textOnAccent,
  },
]);

export const engineCardTitle = style([
  text.row,
  {
    color: vars.ink,
    lineHeight: 1.25,
    marginTop: space["1.5"],
    transition: themeTransition,
  },
]);

export const engineCardBody = style([
  text.label,
  {
    color: vars.inkSoft,
    marginTop: space["1.5"],
    lineHeight: 1.45,
    transition: themeTransition,
  },
]);

export const engineCardBullets = style({
  listStyle: "none",
  margin: 0,
  marginTop: space["1.5"],
  padding: 0,
  display: "flex",
  flexDirection: "column",
  gap: space["1"],
});

export const engineCardBullet = style([
  text.label,
  {
    position: "relative",
    paddingLeft: space["4"],
    color: vars.inkSoft,
    lineHeight: 1.45,
    transition: themeTransition,
    "::before": {
      content: '""',
      position: "absolute",
      left: space["1"],
      top: "0.62em",
      width: 3,
      height: 3,
      borderRadius: radii.pill,
      background: vars.muted,
    },
  },
]);
