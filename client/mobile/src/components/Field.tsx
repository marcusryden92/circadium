import { borderWidth, radii, space } from "@circadium/shared/theme/tokens";
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { useTheme } from "@/theme/useTheme";

export function Field({ label, ...input }: { label: string } & TextInputProps) {
  const theme = useTheme();
  return (
    <View style={styles.field}>
      <Text style={{ color: theme.inkSoft }}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        style={[
          styles.input,
          {
            backgroundColor: theme.surface.content,
            borderColor: theme.rule,
            color: theme.ink,
          },
        ]}
        {...input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: space["1.5"] },
  input: {
    borderRadius: radii.sm,
    borderWidth: borderWidth.hairline,
    fontSize: 16,
    padding: space["3"],
  },
});
