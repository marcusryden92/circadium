import { style } from "@vanilla-extract/css";
import { vars } from "@/lib/theme/tokens.css";
import { space, radii } from "@/lib/theme/scales";
import { text } from "@/lib/theme/typography.css";
import { themeTransition } from "@/lib/theme/transitions";

export const railRow = style([
  text.row,
  {
    gap: space["2.5"],
    color: vars.ink,
    background: "transparent",
    border: "1px solid transparent",
    textAlign: "left",
    width: "100%",
  },
]);

export const railRowActive = style({
  background: vars.glass.bgDeep,
  borderColor: vars.glass.stroke,
  fontWeight: 600,
});

export const railRowNumber = style({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: 20,
  height: 20,
  flexShrink: 0,
  borderRadius: radii.pill,
  border: `1px solid ${vars.glass.stroke}`,
  background: vars.glass.bgSoft,
  fontSize: 10.5,
  fontWeight: 600,
  fontVariantNumeric: "tabular-nums",
  color: vars.muted,
  transition: themeTransition,
  selectors: {
    [`${railRowActive} &`]: {
      background: vars.accent.primary,
      borderColor: vars.accent.primary,
      color: vars.textOnAccent,
    },
  },
});

export const railRowLabel = style({
  flex: 1,
  minWidth: 0,
  overflow: "hidden",
  whiteSpace: "nowrap",
  textOverflow: "ellipsis",
});

export const sheetRow = style([
  text.bodyLg,
  {
    display: "flex",
    alignItems: "center",
    gap: space["2.5"],
    width: "100%",
    padding: `${space["2.5"]}px ${space["2"]}px`,
    borderRadius: radii.sm,
    border: "none",
    background: "transparent",
    color: vars.ink,
    textAlign: "left",
    cursor: "pointer",
    transition: themeTransition,
    selectors: {
      "&:hover": { background: vars.interactive.hoverFill },
    },
  },
]);

export const sheetRowActive = style({
  background: vars.interactive.selectedFill,
  fontWeight: 600,
});

export const sheetRowNumber = style({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: 22,
  height: 22,
  flexShrink: 0,
  borderRadius: radii.pill,
  border: `1px solid ${vars.glass.stroke}`,
  background: vars.glass.bgSoft,
  fontSize: 11,
  fontWeight: 600,
  fontVariantNumeric: "tabular-nums",
  color: vars.muted,
  selectors: {
    [`${sheetRowActive} &`]: {
      background: vars.accent.primary,
      borderColor: vars.accent.primary,
      color: vars.textOnAccent,
    },
  },
});
