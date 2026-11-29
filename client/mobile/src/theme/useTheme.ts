import { dark, light, type ThemeTokens } from "@circadium/shared/theme/tokens";
import { useColorScheme } from "react-native";

/** Follows the phone's appearance setting. */
export function useTheme(): ThemeTokens {
  return useColorScheme() === "dark" ? dark : light;
}
