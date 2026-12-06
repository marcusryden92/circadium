import { style } from "@vanilla-extract/css";
import { vars } from "@/lib/theme/tokens.css";
import { space } from "@/lib/theme/scales";
import { text } from "@/lib/theme/typography.css";

export const root = style({
  display: "flex",
  flexDirection: "column",
  gap: space["2"],
});

export const warning = style([
  text.bodySm,
  { color: vars.ink, lineHeight: 1.45, margin: 0 },
]);

export const group = style({
  display: "flex",
  flexDirection: "column",
  gap: space["0.5"],
});

export const groupTitle = style([
  text.bodySm,
  { color: vars.ink, fontWeight: 600, margin: 0 },
]);

export const steps = style([
  text.bodySm,
  {
    color: vars.inkSoft,
    lineHeight: 1.45,
    margin: 0,
    paddingLeft: space["4"],
  },
]);

export const note = style([
  text.bodySm,
  { color: vars.muted, lineHeight: 1.45, margin: 0 },
]);

export const helpLink = style({
  color: vars.ink,
  textDecoration: "underline",
});
