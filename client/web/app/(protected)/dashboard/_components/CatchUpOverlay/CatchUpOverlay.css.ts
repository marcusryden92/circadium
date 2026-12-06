import { style } from "@vanilla-extract/css";
import { vars } from "@/lib/theme/tokens.css";
import { space, media, radii } from "@/lib/theme/scales";
import { display, text, fieldLabel } from "@/lib/theme/typography.css";
import { themeTransition } from "@/lib/theme/transitions";

// Desktop: the app's standard modal (the confirm dialog's overlay and panel)
// with this dialog's own column layout inside it.
export const panel = style({
  display: "flex",
  flexDirection: "column",
  gap: space["4"],
});

export const header = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: space["3"],
});

// The counter and Close sit together at the right; without a heading (the
// mobile sheet draws its own) they still keep that side.
export const headerMeta = style({
  display: "flex",
  alignItems: "center",
  gap: space["3"],
  marginLeft: "auto",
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
