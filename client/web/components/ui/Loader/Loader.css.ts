import { style } from "@vanilla-extract/css";
import { vars } from "@/lib/theme/tokens.css";

// The animation itself is the brand stylesheet (imported by Loader.tsx); this
// only themes it. Doubled with the brand class so it beats the brand's own
// default disc whatever order the two stylesheets load in.
export const themed = style({
  selectors: {
    "&.circadium-loader": {
      vars: { "--circadium-loader-bg": vars.loader.disc },
      mixBlendMode: vars.loader.blend,
      flexShrink: 0,
    },
  },
});
