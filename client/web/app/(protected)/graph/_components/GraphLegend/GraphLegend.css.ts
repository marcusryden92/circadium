import { style } from "@vanilla-extract/css";
import { space } from "@/lib/theme/scales";

export const legendItem = style({
  display: "inline-flex",
  alignItems: "center",
  gap: space["1.5"],
});
