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
