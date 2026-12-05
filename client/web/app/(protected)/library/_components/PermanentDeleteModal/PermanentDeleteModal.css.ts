import { style } from "@vanilla-extract/css";
import { vars } from "@/lib/theme/tokens.css";
import { space } from "@/lib/theme/scales";
import { text, fieldLabel } from "@/lib/theme/typography.css";

export const body = style([
  text.bodySm,
  {
    display: "flex",
    flexDirection: "column",
    gap: space["3"],
    color: vars.inkSoft,
    maxHeight: "50vh",
    overflowY: "auto",
  },
]);

export const section = style({
  display: "flex",
  flexDirection: "column",
  gap: space["1"],
});

export const sectionHead = style([fieldLabel, { color: vars.ink }]);

export const list = style({
  margin: 0,
  paddingLeft: space["4"],
  display: "flex",
  flexDirection: "column",
  gap: space["0.5"],
});
