import { style, keyframes } from "@vanilla-extract/css";
import { vars } from "@/lib/theme/tokens.css";

export const searchWrap = style({
  position: "relative",
  zIndex: 100,
  isolation: "isolate",
});

export const searchIcon = style({
  position: "absolute",
  top: "50%",
  left: 10,
  transform: "translateY(-50%)",
  color: vars.muted,
  display: "inline-flex",
});

export const searchSpinner = style({
  position: "absolute",
  top: "50%",
  right: 10,
  transform: "translateY(-50%)",
  color: vars.muted,
  display: "inline-flex",
});

// Boxed <Input> with extra left/right padding for the inline search icon +
// spinner overlay; the doubled selector beats the recipe's padding.
export const textInput = style({
  selectors: {
    "&&": { padding: "9px 36px 9px 32px" },
  },
});

const spinKeyframe = keyframes({
  to: { transform: "translateY(-50%) rotate(360deg)" },
});

export const spinning = style({
  animationName: spinKeyframe,
  animationDuration: "0.9s",
  animationTimingFunction: "linear",
  animationIterationCount: "infinite",
});
