import { enumerateDays } from "@circadium/shared/calendar-core/layout";
import {
  borderWidth,
  space,
  type ThemeTokens,
} from "@circadium/shared/theme/tokens";
import { format } from "date-fns";
import { useMemo } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { GUTTER_WIDTH, type GridMetrics } from "@/calendar/gridMetrics";
import {
  pageOffset,
  positionRange,
  type PagePosition,
} from "@/calendar/paging";
import { todayTint } from "@/theme/todayTint";

const HEIGHT = 40;

/**
 * The day names above the pages. Cells sit at the offsets of their pages,
 * counted from the page the pager was laid out on, and the pager's own scroll
 * moves them on the native side, so they cannot lag behind.
 */
export function DayHeaderStrip({
  position,
  openedIndex,
  scrollX,
  weekStartDay,
  metrics,
  today,
  tokens,
}: {
  position: PagePosition;
  openedIndex: number;
  scrollX: Animated.Value;
  weekStartDay: number;
  metrics: GridMetrics;
  today: Date;
  tokens: ThemeTokens;
}) {
  const { pageWidth, columnWidth } = metrics;
  const translateX = useMemo(
    () => Animated.subtract(pageOffset(openedIndex, pageWidth), scrollX),
    [openedIndex, pageWidth, scrollX],
  );
  const { index } = position;
  return (
    <View style={[styles.row, { borderBottomColor: tokens.rule }]}>
      <View style={[styles.window, { width: pageWidth }]}>
        <Animated.View style={[styles.strip, { transform: [{ translateX }] }]}>
          {[index - 1, index, index + 1].map((page) => (
            <View
              key={page}
              accessibilityElementsHidden={page !== index}
              importantForAccessibility={
                page === index ? "auto" : "no-hide-descendants"
              }
              style={[
                styles.page,
                { left: (page - openedIndex) * pageWidth, width: pageWidth },
              ]}
            >
              {enumerateDays(
                positionRange({ ...position, index: page }, weekStartDay),
              ).map((day) => (
                <DayCell
                  key={day.getTime()}
                  day={day}
                  isToday={day.getTime() === today.getTime()}
                  tokens={tokens}
                  width={columnWidth}
                />
              ))}
            </View>
          ))}
        </Animated.View>
      </View>
    </View>
  );
}

function DayCell({
  day,
  isToday,
  width,
  tokens,
}: {
  day: Date;
  isToday: boolean;
  width: number;
  tokens: ThemeTokens;
}) {
  return (
    <View
      accessible
      accessibilityLabel={`${format(day, "EEEE, MMMM d")}${isToday ? ", today" : ""}`}
      style={[
        styles.cell,
        { width, borderLeftColor: tokens.rule },
        isToday && { backgroundColor: todayTint(tokens) },
      ]}
    >
      <Text
        allowFontScaling={false}
        style={[
          styles.name,
          { color: isToday ? tokens.accent.now : tokens.muted },
        ]}
      >
        {format(day, "EEE")}
      </Text>
      <Text
        allowFontScaling={false}
        style={[
          styles.number,
          { color: isToday ? tokens.accent.now : tokens.ink },
        ]}
      >
        {day.getDate()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  cell: {
    alignItems: "center",
    borderLeftWidth: borderWidth.hairline,
    height: HEIGHT,
    justifyContent: "center",
  },
  name: { fontSize: 10.5, fontWeight: "600" },
  number: { fontSize: 15, fontVariant: ["tabular-nums"], fontWeight: "600" },
  page: { flexDirection: "row", position: "absolute", top: space.none },
  row: {
    borderBottomWidth: borderWidth.hairline,
    height: HEIGHT + borderWidth.hairline,
    paddingLeft: GUTTER_WIDTH,
  },
  strip: { height: HEIGHT },
  window: { height: HEIGHT, overflow: "hidden" },
});
