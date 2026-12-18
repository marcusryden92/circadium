import { style } from "@vanilla-extract/css";
import { vars } from "@/lib/theme/tokens.css";
import { space } from "@/lib/theme/scales";

export const panel = style({
  display: "flex",
  flexDirection: "column",
  gap: space["12"],
  padding: space["20"],
  background: vars.paper,
  color: vars.ink,
});

export const row = style({
  display: "flex",
  alignItems: "center",
  flexWrap: "wrap",
  gap: space["12"],
});
