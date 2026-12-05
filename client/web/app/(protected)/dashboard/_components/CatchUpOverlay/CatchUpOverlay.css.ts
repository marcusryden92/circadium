import { style } from "@vanilla-extract/css";
import { vars } from "@/lib/theme/tokens.css";
import { space, media, radii } from "@/lib/theme/scales";
import { popover } from "@/lib/theme/recipes.css";
import { display, text, fieldLabel } from "@/lib/theme/typography.css";
import { themeTransition } from "@/lib/theme/transitions";

// Desktop: covers the shell canvas it is portaled into. The scrim keeps the
// page readable underneath without competing with the card.
export const scrim = style({
  position: "absolute",
  inset: 0,
  zIndex: 10,
  background: vars.overlay,
});

export const canvas = style({
  position: "absolute",
  inset: 0,
  zIndex: 11,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: space["6"],
  pointerEvents: "none",
});

export const panel = style([
  popover({ size: "xl" }),
  {
    pointerEvents: "auto",
    width: "min(520px, 100%)",
    display: "flex",
    flexDirection: "column",
    gap: space["4"],
    padding: space["6"],
    color: vars.ink,
  },
]);

export const header = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: space["3"],
});

export const counter = style([
  fieldLabel,
  {
    color: vars.muted,
    fontVariantNumeric: "tabular-nums",
  },
]);

export const closeButton = style([
  text.bodySm,
  {
    background: "none",
    border: "none",
    cursor: "pointer",
    padding: `${space["1"]}px ${space["2"]}px`,
    borderRadius: radii.xs,
    color: vars.inkSoft,
    transition: themeTransition,
    selectors: {
      "&:hover": { color: vars.ink },
      "&:focus-visible": {
        outline: `2px solid ${vars.ink}`,
        outlineOffset: 2,
      },
    },
  },
]);

export const card = style({
  display: "flex",
  flexDirection: "column",
  gap: space["2"],
  padding: `${space["2"]}px 0`,
  minHeight: 96,
});

export const cardTitle = style([
  display.panelTitle,
  {
    color: vars.ink,
    margin: 0,
    overflowWrap: "anywhere",
  },
]);

export const cardMeta = style([
  text.bodySm,
  {
    color: vars.muted,
    margin: 0,
  },
]);

export const actions = style({
  display: "flex",
  flexWrap: "wrap",
  gap: space["2"],
  "@media": {
    [media.mobile]: {
      flexDirection: "column-reverse",
    },
  },
});

export const doneButton = style({
  background: vars.status.success,
  color: vars.textOnAccent,
});

export const finished = style([
  text.body,
  {
    margin: 0,
    padding: `${space["4"]}px 0`,
    color: vars.inkSoft,
  },
]);
