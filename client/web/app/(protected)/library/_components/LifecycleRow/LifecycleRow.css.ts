import { style } from "@vanilla-extract/css";
import { vars } from "@/lib/theme/tokens.css";
import { space, media } from "@/lib/theme/scales";
import { text } from "@/lib/theme/typography.css";
import { themeTransition } from "@/lib/theme/transitions";

export const row = style([
  text.row,
  {
    display: "grid",
    gridTemplateColumns: "28px minmax(0, 1fr) auto",
    alignItems: "center",
    gap: space["2"],
    padding: "10px 8px",
    borderBottom: `1px solid ${vars.rule}`,
    color: vars.ink,
    cursor: "pointer",
    transition: themeTransition,
    selectors: {
      "&:hover": {
        background: vars.interactive.hoverFill,
      },
    },
  },
]);

export const rowSelected = style({
  background: vars.interactive.selectedFill,
  selectors: {
    "&:hover": {
      background: vars.interactive.selectedFill,
    },
  },
});

export const main = style({
  display: "flex",
  flexDirection: "column",
  gap: space["1"],
  minWidth: 0,
});

export const title = style({
  fontWeight: 500,
  color: vars.ink,
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
});

export const meta = style([
  text.bodySm,
  {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: `${space["1"]}px ${space["2.5"]}px`,
    color: vars.inkSoft,
    fontVariantNumeric: "tabular-nums",
  },
]);

export const metaItem = style({
  display: "inline-flex",
  alignItems: "center",
  gap: space["1"],
  minWidth: 0,
});

export const metaDone = style({
  color: vars.status.success,
  fontWeight: 600,
});

export const blockedNote = style({
  color: vars.status.warning,
});

export const actions = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "flex-end",
  gap: space["1.5"],
  color: vars.muted,
});

// Icon-only on phones; the button keeps its aria-label.
export const actionLabel = style({
  "@media": {
    [media.mobile]: { display: "none" },
  },
});

// Deleting for good is offered, never pushed: red text and icon with no fill,
// so Restore stays the row's visible answer.
export const dangerAction = style([
  text.bodySm,
  {
    display: "inline-flex",
    alignItems: "center",
    gap: space["1.5"],
    padding: `${space["1"]}px ${space["2"]}px`,
    background: "none",
    border: "none",
    cursor: "pointer",
    color: vars.status.error,
    fontWeight: 600,
    whiteSpace: "nowrap",
    selectors: {
      "&:hover": { textDecoration: "underline", textUnderlineOffset: 3 },
      "&:focus-visible": {
        outline: `2px solid ${vars.status.error}`,
        outlineOffset: 2,
      },
    },
  },
]);

export const head = style([
  text.bodySm,
  {
    display: "grid",
    gridTemplateColumns: "28px minmax(0, 1fr) auto",
    alignItems: "center",
    gap: space["2"],
    padding: "12px 8px 10px",
    borderBottom: `1px solid ${vars.rule}`,
    position: "sticky",
    top: 0,
    background: vars.surface.content,
    color: vars.inkSoft,
    zIndex: 1,
    transition: themeTransition,
  },
]);
