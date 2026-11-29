import type { GridViewType } from "@circadium/shared/calendar-core/grid";
import {
  radii,
  space,
  type ThemeTokens,
} from "@circadium/shared/theme/tokens";
import { Pressable, StyleSheet, Text, View } from "react-native";

const VIEWS: { view: GridViewType; label: string }[] = [
  { view: "threeDay", label: "3 days" },
  { view: "week", label: "Week" },
];

export function HeaderBar({
  title,
  view,
  loading,
  notice,
  tokens,
  onToday,
  onView,
  onReload,
  onSignOut,
}: {
  title: string;
  view: GridViewType;
  loading: boolean;
  notice: string | null;
  tokens: ThemeTokens;
  onToday: () => void;
  onView: (view: GridViewType) => void;
  onReload: () => void;
  onSignOut: () => void;
}) {
  return (
    <View style={styles.bar}>
      <Text
        accessibilityRole="header"
        maxFontSizeMultiplier={1.3}
        numberOfLines={1}
        style={[styles.title, { color: tokens.ink }]}
      >
        {title}
      </Text>
      <View style={styles.actions}>
        <HeaderButton label="Today" onPress={onToday} tokens={tokens} />
        <View style={styles.group}>
          {VIEWS.map((option) => (
            <HeaderButton
              key={option.view}
              label={option.label}
              onPress={() => onView(option.view)}
              selected={option.view === view}
              tokens={tokens}
            />
          ))}
        </View>
        <View style={styles.trailing}>
          <HeaderButton
            disabled={loading}
            label={loading ? "Loading" : "Reload"}
            onPress={onReload}
            tokens={tokens}
          />
          <HeaderButton label="Sign out" onPress={onSignOut} tokens={tokens} />
        </View>
      </View>
      {notice !== null && (
        <Text
          accessibilityRole="alert"
          maxFontSizeMultiplier={1.3}
          style={{ color: tokens.status.error }}
        >
          {notice}
        </Text>
      )}
    </View>
  );
}

function HeaderButton({
  label,
  onPress,
  tokens,
  disabled = false,
  selected,
}: {
  label: string;
  onPress: () => void;
  tokens: ThemeTokens;
  disabled?: boolean;
  selected?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      hitSlop={{ top: space["1.5"], bottom: space["1.5"] }}
      onPress={onPress}
      style={[
        styles.button,
        selected && { backgroundColor: tokens.interactive.selectedFill },
        disabled && styles.disabled,
      ]}
    >
      <Text
        maxFontSizeMultiplier={1.2}
        style={[styles.label, { color: tokens.inkSoft }]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  actions: { alignItems: "center", flexDirection: "row", gap: space["1"] },
  bar: {
    gap: space["1"],
    paddingBottom: space["1"],
    paddingHorizontal: space["3"],
  },
  button: {
    borderRadius: radii.sm,
    justifyContent: "center",
    minHeight: 32,
    paddingHorizontal: space["2"],
  },
  disabled: { opacity: 0.5 },
  group: { flexDirection: "row" },
  label: { fontSize: 13, fontWeight: "600" },
  title: { fontSize: 22, fontWeight: "600" },
  trailing: { flexDirection: "row", marginLeft: "auto" },
});
