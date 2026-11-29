import { radii, space } from "@circadium/shared/theme/tokens";
import { Pressable, StyleSheet, Text } from "react-native";
import { useTheme } from "@/theme/useTheme";

export function Button({
  label,
  onPress,
  disabled = false,
  variant = "primary",
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: "primary" | "quiet";
}) {
  const theme = useTheme();
  const primary = variant === "primary";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        primary && { backgroundColor: theme.accent.primary },
        disabled && styles.disabled,
      ]}
    >
      <Text
        style={[
          styles.label,
          { color: primary ? theme.textOnAccent : theme.inkSoft },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: "center",
    borderRadius: radii.md,
    paddingHorizontal: space["4"],
    paddingVertical: space["3"],
  },
  disabled: { opacity: 0.5 },
  label: { fontSize: 16, fontWeight: "600" },
});
