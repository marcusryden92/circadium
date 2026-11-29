import type { ThemeTokens } from "@circadium/shared/theme/tokens";
import { mixColor } from "@/theme/color";

/** Today's column and its header cell. */
export function todayTint(tokens: ThemeTokens): string {
  return mixColor(tokens.accent.now, 4);
}
