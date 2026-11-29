import type { CalendarRange } from "@circadium/shared/calendar-core/model";
import { borderWidth, type ThemeTokens } from "@circadium/shared/theme/tokens";
import { memo, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import {
  EVENTS_INSET_LEFT,
  EVENTS_INSET_RIGHT_SHARE,
  GRID_HEIGHT,
  HOUR_HEIGHT,
  type GridMetrics,
} from "@/calendar/gridMetrics";
import { NativeTile, TileEdges } from "@/calendar/NativeTile";
import { nativeTileStyle } from "@/calendar/nativeTileStyle";
import { NowLine } from "@/calendar/NowLine";
import { layoutPage, type DayLayout } from "@/calendar/pageLayout";
import { tileLabel } from "@/calendar/tileText";
import type { CalendarSource } from "@/calendar/useCalendarSource";
import { todayTint } from "@/theme/todayTint";

/** One page of the pager: the days of `range`, side by side. */
export const DayPage = memo(function DayPage({
  source,
  range,
  metrics,
  today,
  tokens,
}: {
  source: CalendarSource;
  range: CalendarRange;
  metrics: GridMetrics;
  today: Date;
  tokens: ThemeTokens;
}) {
  const days = useMemo(
    () => layoutPage(source, range, HOUR_HEIGHT),
    [source, range],
  );
  const { columnWidth, pageWidth } = metrics;
  return (
    <View style={{ width: pageWidth, height: GRID_HEIGHT }}>
      <SlotLines color={tokens.rule} />
      {days.map((day, index) => (
        <DayColumn
          key={day.day.getTime()}
          isToday={day.day.getTime() === today.getTime()}
          layout={day}
          left={index * columnWidth}
          metrics={metrics}
          tokens={tokens}
        />
      ))}
      <NowLine columnWidth={columnWidth} range={range} tokens={tokens} />
    </View>
  );
});

const DayColumn = memo(function DayColumn({
  layout,
  left,
  metrics,
  isToday,
  tokens,
}: {
  layout: DayLayout;
  left: number;
  metrics: GridMetrics;
  isToday: boolean;
  tokens: ThemeTokens;
}) {
  return (
    <View
      style={[
        styles.column,
        { left, width: metrics.columnWidth, borderLeftColor: tokens.rule },
        isToday && { backgroundColor: todayTint(tokens) },
      ]}
    >
      {layout.windows.map(({ key, event, segment }) => {
        const look = nativeTileStyle(event, tokens);
        return (
          <View
            key={key}
            accessible
            accessibilityLabel={tileLabel(event)}
            style={[
              styles.window,
              {
                top: segment.top,
                height: segment.height,
                backgroundColor: look.fill,
              },
            ]}
          >
            <TileEdges edges={look.edges} />
          </View>
        );
      })}
      <View style={styles.events}>
        {layout.tiles.map(({ key, event, box }) => (
          <NativeTile
            key={key}
            box={box}
            event={event}
            eventsWidth={metrics.eventsWidth}
            tokens={tokens}
          />
        ))}
      </View>
    </View>
  );
});

// Fainter instead of dotted: React Native does not dot a single side reliably.
const SlotLines = memo(function SlotLines({ color }: { color: string }) {
  return Array.from({ length: 48 }, (_, slot) => (
    <View
      key={slot}
      style={[
        styles.slotLine,
        { top: (slot * HOUR_HEIGHT) / 2, backgroundColor: color },
        slot % 2 === 1 && styles.minorSlotLine,
      ]}
    />
  ));
});

const styles = StyleSheet.create({
  // Explicit layers: without them, tiles sort by their stacking depth among
  // everything on the page, now line included.
  column: {
    borderLeftWidth: borderWidth.hairline,
    bottom: 0,
    position: "absolute",
    top: 0,
    zIndex: 1,
  },
  events: {
    bottom: 0,
    left: EVENTS_INSET_LEFT,
    position: "absolute",
    right: `${EVENTS_INSET_RIGHT_SHARE * 100}%`,
    top: 0,
    zIndex: 1,
  },
  minorSlotLine: { opacity: 0.5 },
  slotLine: {
    height: borderWidth.hairline,
    left: 0,
    position: "absolute",
    right: 0,
  },
  window: { left: 0, position: "absolute", right: 0 },
});
