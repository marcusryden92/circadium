import { nowLinePosition } from "@circadium/shared/calendar-core/grid";
import type { CalendarRange } from "@circadium/shared/calendar-core/model";
import { borderWidth, type ThemeTokens } from "@circadium/shared/theme/tokens";
import { StyleSheet, View } from "react-native";
import { useNow } from "@/calendar/clock";
import { HOUR_HEIGHT } from "@/calendar/gridMetrics";

/** Alone in ticking, so a minute passing redraws one View and no tiles. */
export function NowLine({
  range,
  columnWidth,
  tokens,
}: {
  range: CalendarRange;
  columnWidth: number;
  tokens: ThemeTokens;
}) {
  const position = nowLinePosition(useNow(), range, HOUR_HEIGHT);
  if (!position) return null;
  return (
    <View
      testID="now-line"
      style={[
        styles.line,
        {
          backgroundColor: tokens.accent.now,
          left: position.dayIndex * columnWidth + borderWidth.hairline,
          top: position.top,
          width: columnWidth - borderWidth.hairline,
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  line: {
    height: borderWidth.medium,
    pointerEvents: "none",
    position: "absolute",
    zIndex: 2,
  },
});
