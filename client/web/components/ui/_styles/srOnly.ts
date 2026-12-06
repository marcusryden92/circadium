import type { CSSProperties } from "react";
import { space } from "@/lib/theme";

// Hides an element visually while keeping it in the accessibility tree, for
// dialog titles that screen readers need but the layout does not show.
export const srOnly: CSSProperties = {
  position: "absolute",
  width: 1,
  height: 1,
  padding: 0,
  margin: `-${space["px"]}`,
  overflow: "hidden",
  clip: "rect(0, 0, 0, 0)",
  whiteSpace: "nowrap",
  border: 0,
};
