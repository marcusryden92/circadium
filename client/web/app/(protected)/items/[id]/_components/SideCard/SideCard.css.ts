import { style } from "@vanilla-extract/css";
import { vars } from "@/lib/theme/tokens.css";
import { text, display } from "@/lib/theme/typography.css";
import { themeTransition } from "@/lib/theme/transitions";
import { space } from "@/lib/theme/scales";

export const card = style({
  padding: "12px 0",
  borderBottom: `1px solid ${vars.rule}`,
  transition: themeTransition,
  selectors: {
    "&:last-child": { borderBottom: "none" },
  },
});

export const cardSectionTitle = style([
  display.listTitle,
  {
    color: vars.ink,
    transition: themeTransition,
  },
]);

export const cardLink = style([
  text.microLabel,
  {
    fontWeight: 600,
    letterSpacing: "0.04em",
    textTransform: "uppercase",
    color: vars.muted,
    textDecoration: "none",
    transition: themeTransition,
    selectors: {
      "&:hover": { color: vars.ink },
    },
  },
]);

export const cardError = style([
  text.bodySm,
  {
    color: vars.status.error,
    marginTop: space["1.5"],
    lineHeight: 1.45,
  },
]);
