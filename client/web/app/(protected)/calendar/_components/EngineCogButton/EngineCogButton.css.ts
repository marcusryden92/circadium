import { style } from "@vanilla-extract/css";
import { vars } from "@/lib/theme/tokens.css";
import { media, radii } from "@/lib/theme/scales";
import { pillBtn } from "@/lib/theme/recipes.css";
import { themeTransition } from "@/lib/theme/transitions";

const COG_WIDTH = 32;

export const engineCogBtn = style([
  pillBtn({ variant: "glass", size: "sm" }),
  {
    position: "absolute",
    top: 15,
    right: 15,
    width: COG_WIDTH,
    height: COG_WIDTH,
    justifyContent: "center",
    padding: 0,
    zIndex: 10,
    flexShrink: 0,
    "@media": {
      [media.mobile]: {
        position: "relative",
        top: "auto",
        right: "auto",
        width: 40,
        height: 40,
      },
    },
  },
]);

export const engineCogAlertDot = style({
  position: "absolute",
  top: 3,
  right: 3,
  width: 7,
  height: 7,
  borderRadius: radii.pill,
  border: `1.5px solid ${vars.paper}`,
  transition: themeTransition,
});
