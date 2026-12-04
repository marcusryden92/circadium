import { style } from "@vanilla-extract/css";
import { vars } from "@/lib/theme/tokens.css";
import { radii } from "@/lib/theme/scales";
import { themeTransition } from "@/lib/theme/transitions";

// A native range input (transparent track, only its thumb visible) layered
// over a bordered track bar and a solid fill bar. The fill width carries a
// thumb-radius correction (see RangeSlider.tsx) so its right edge tracks the
// thumb centre.
export const SLIDER_THUMB = 13;
const SLIDER_TRACK_HEIGHT = 6;

export const track = style({
  position: "relative",
  height: SLIDER_THUMB,
});

export const bar = style({
  position: "absolute",
  left: 0,
  right: 0,
  top: "50%",
  transform: "translateY(-50%)",
  height: SLIDER_TRACK_HEIGHT,
  borderRadius: radii.pill,
  background: "transparent",
  border: `1px solid ${vars.glass.stroke}`,
  pointerEvents: "none",
  transition: themeTransition,
});

export const fill = style({
  position: "absolute",
  left: 0,
  top: "50%",
  transform: "translateY(-50%)",
  height: SLIDER_TRACK_HEIGHT,
  borderRadius: radii.pill,
  background: vars.inkSoft,
  pointerEvents: "none",
  transition: themeTransition,
});

export const input = style({
  position: "absolute",
  inset: 0,
  width: "100%",
  height: "100%",
  margin: 0,
  WebkitAppearance: "none",
  appearance: "none",
  background: "transparent",
  outline: "none",
  cursor: "pointer",
  selectors: {
    "&::-webkit-slider-thumb": {
      WebkitAppearance: "none",
      appearance: "none",
      width: SLIDER_THUMB,
      height: SLIDER_THUMB,
      borderRadius: radii.pill,
      background: vars.ink,
      border: "none",
      cursor: "pointer",
    },
    "&::-moz-range-thumb": {
      width: SLIDER_THUMB,
      height: SLIDER_THUMB,
      border: "none",
      borderRadius: radii.pill,
      background: vars.ink,
      cursor: "pointer",
    },
    "&::-moz-range-track": {
      background: "transparent",
    },
  },
});
