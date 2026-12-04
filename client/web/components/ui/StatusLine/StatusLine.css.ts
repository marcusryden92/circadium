import { styleVariants } from "@vanilla-extract/css";
import { vars, text } from "@/lib/theme";

export const placement = styleVariants({
  footer: [text.label, { flex: 1, color: vars.muted }],
  inline: [text.bodySm],
});

export const tone = styleVariants({
  success: { color: vars.status.success },
  error: { color: vars.status.error },
});
