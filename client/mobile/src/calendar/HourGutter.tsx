import { hourLabels } from "@circadium/shared/calendar-core/grid";
import { space, type ThemeTokens } from "@circadium/shared/theme/tokens";
import { memo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { GRID_HEIGHT, GUTTER_WIDTH, HOUR_HEIGHT } from "@/calendar/gridMetrics";

const HOUR_LABELS = hourLabels();
const LABEL_HEIGHT = 14;

/** Every hour is labelled on every day, DST days included. */
export const HourGutter = memo(function HourGutter({
  tokens,
}: {
  tokens: ThemeTokens;
}) {
  return (
    <View style={styles.gutter}>
      {HOUR_LABELS.map(({ hour, label }) => (
        <Text
          key={hour}
          allowFontScaling={false}
          style={[
            styles.label,
            {
              color: tokens.muted,
              top: (hour + 0.25) * HOUR_HEIGHT - LABEL_HEIGHT / 2,
            },
          ]}
        >
          {label}
        </Text>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  gutter: { height: GRID_HEIGHT, width: GUTTER_WIDTH },
  label: {
    fontSize: 10.5,
    fontVariant: ["tabular-nums"],
    fontWeight: "600",
    lineHeight: LABEL_HEIGHT,
    position: "absolute",
    right: space["2"],
  },
});
