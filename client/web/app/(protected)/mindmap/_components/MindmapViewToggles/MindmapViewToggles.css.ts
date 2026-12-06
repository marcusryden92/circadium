import { style } from "@vanilla-extract/css";
import { vars } from "@/lib/theme/tokens.css";
import { space, media } from "@/lib/theme/scales";
import { text, fieldLabel } from "@/lib/theme/typography.css";
import { themeTransition } from "@/lib/theme/transitions";

export const controlGroup = style({
  display: "flex",
  alignItems: "center",
  gap: space["2"],
});

export const controlLabel = style([
  fieldLabel,
  {
    transition: themeTransition,
  },
]);

export const zoomTrack = style({
  width: 280,
  "@media": {
    [media.tablet]: { width: 200 },
    [media.mobile]: { width: 150 },
  },
});

export const sheetRow = style({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: space["4"],
  minHeight: 44,
  padding: `0 ${space["2"]}px`,
});

export const sheetRowLabel = style([
  text.body,
  {
    color: vars.ink,
    fontWeight: 500,
  },
]);

export const sheetZoomTrack = style({
  flex: 1,
  maxWidth: 320,
});
