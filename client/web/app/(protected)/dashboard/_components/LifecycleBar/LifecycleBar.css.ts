import { style } from "@vanilla-extract/css";
import { vars } from "@/lib/theme/tokens.css";
import { space, media, radii } from "@/lib/theme/scales";
import { text } from "@/lib/theme/typography.css";
import { themeTransition } from "@/lib/theme/transitions";

// Full width of the card, above the sections. The warning color carries the
// bar, so the ink on it is the theme's own ink in both modes.
export const bar = style({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: `${space["2"]}px ${space["3.5"]}px`,
  padding: `${space["3"]}px ${space["5"]}px`,
  background: vars.status.warning,
  color: vars.ink,
  transition: themeTransition,
  "@media": {
    [media.mobile]: {
      padding: `${space["3"]}px ${space["4"]}px`,
    },
  },
});

export const barText = style([
  text.body,
  {
    flex: "1 1 220px",
    margin: 0,
    fontWeight: 600,
    color: "inherit",
  },
]);

export const barActions = style({
  display: "inline-flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: space["3"],
});

export const primaryButton = style({
  background: vars.status.success,
  color: vars.textOnAccent,
  borderRadius: radii.pill,
});

// The other answers stay quiet: underlined text, no fill, so the one button
// reads as the answer the bar hopes for.
export const quietLink = style([
  text.bodySm,
  {
    background: "none",
    border: "none",
    padding: `${space["1"]}px ${space["0.5"]}px`,
    cursor: "pointer",
    color: "inherit",
    fontWeight: 600,
    textDecoration: "underline",
    textUnderlineOffset: 3,
    selectors: {
      "&:hover": { textDecorationThickness: 2 },
      "&:focus-visible": {
        outline: `2px solid ${vars.ink}`,
        outlineOffset: 2,
      },
    },
  },
]);
