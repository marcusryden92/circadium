import { style } from "@vanilla-extract/css";
import { vars } from "@/lib/theme/tokens.css";
import { space } from "@/lib/theme/scales";
import { text } from "@/lib/theme/typography.css";
import { themeTransition } from "@/lib/theme/transitions";

// Quiet single-line structural action (nest under a goal) — the card border
// comes from the shared card style; this is just the row.
export const nestActionRow = style([
  text.bodySm,
  {
    display: "flex",
    alignItems: "center",
    gap: space["2"],
    width: "100%",
    fontWeight: 600,
    color: vars.inkSoft,
    background: "transparent",
    border: "none",
    padding: "6px 0",
    cursor: "pointer",
    textAlign: "left",
    transition: themeTransition,
    selectors: {
      "&:hover": { color: vars.ink },
    },
  },
]);

export const nestModalBody = style({
  display: "flex",
  flexDirection: "column",
  gap: space["3"],
});
