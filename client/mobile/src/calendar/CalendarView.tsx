import {
  viewDayCount,
  type GridViewType,
} from "@circadium/shared/calendar-core/grid";
import { space } from "@circadium/shared/theme/tokens";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  Animated,
  PixelRatio,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  type ScrollViewInstance,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useToday, useZone } from "@/calendar/clock";
import { DayHeaderStrip } from "@/calendar/DayHeaderStrip";
import { gridMetrics, OPENING_OFFSET } from "@/calendar/gridMetrics";
import { HeaderBar } from "@/calendar/HeaderBar";
import { HourGutter } from "@/calendar/HourGutter";
import { Pager } from "@/calendar/Pager";
import {
  goToDay,
  openPosition,
  pageOffset,
  positionRange,
  rangeTitle,
  switchView,
  type PagePosition,
} from "@/calendar/paging";
import { useCalendarLoad, useCalendarSource } from "@/calendar/useCalendarSource";
import { useServices } from "@/session/SessionProvider";
import { useTheme } from "@/theme/useTheme";

const OPENING_SCROLL = { x: 0, y: OPENING_OFFSET };

/** The calendar once there is data: header, day strip, gutter and pages. */
export function CalendarView() {
  const { session } = useServices();
  const { loading, failed, externalFailed, refetch } = useCalendarLoad();
  const source = useCalendarSource();
  const { weekStartDay } = source;
  const tokens = useTheme();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const today = useToday();
  const zone = useZone();
  const vertical = useRef<ScrollViewInstance>(null);

  const [position, setPosition] = useState(() => openPosition(new Date()));
  // Held days are midnights of the zone they were made in.
  const [anchoredZone, setAnchoredZone] = useState(zone);
  if (anchoredZone !== zone) {
    setAnchoredZone(zone);
    setPosition(goToDay(position, new Date()));
  }

  const { view } = position;
  const width = windowWidth - insets.left - insets.right;
  const metrics = useMemo(
    () =>
      gridMetrics({
        width,
        columns: viewDayCount(view),
        pixelRatio: PixelRatio.get(),
      }),
    [width, view],
  );
  const pager = useMountedPager(position, metrics.pageWidth);

  const onIndex = useCallback((index: number) => {
    setPosition((held) => (held.index === index ? held : { ...held, index }));
  }, []);
  const onToday = useCallback(() => {
    setPosition((held) => goToDay(held, new Date()));
    vertical.current?.scrollTo({ y: OPENING_OFFSET, animated: true });
  }, []);
  const onView = useCallback(
    (next: GridViewType) =>
      setPosition((held) => switchView(held, next, weekStartDay)),
    [weekStartDay],
  );

  return (
    <View
      style={[
        styles.fill,
        {
          backgroundColor: tokens.paper,
          paddingLeft: insets.left,
          paddingRight: insets.right,
          paddingTop: insets.top,
        },
      ]}
    >
      <HeaderBar
        loading={loading}
        notice={notice(failed, externalFailed)}
        onReload={refetch}
        onSignOut={() => void session.signOut()}
        onToday={onToday}
        onView={onView}
        title={rangeTitle(positionRange(position, weekStartDay))}
        tokens={tokens}
        view={view}
      />
      <DayHeaderStrip
        metrics={metrics}
        openedIndex={pager.openedIndex}
        position={position}
        scrollX={pager.scrollX}
        today={today}
        tokens={tokens}
        weekStartDay={weekStartDay}
      />
      <ScrollView
        ref={vertical}
        contentContainerStyle={{ paddingBottom: insets.bottom + space["4"] }}
        contentOffset={OPENING_SCROLL}
        directionalLockEnabled
        showsVerticalScrollIndicator={false}
        style={styles.fill}
      >
        <View style={styles.row}>
          <HourGutter tokens={tokens} />
          <Pager
            key={pager.key}
            anchor={position.anchor}
            metrics={metrics}
            onIndex={onIndex}
            openedIndex={pager.openedIndex}
            scrollX={pager.scrollX}
            source={source}
            today={today}
            tokens={tokens}
            view={view}
          />
        </View>
      </ScrollView>
    </View>
  );
}

/**
 * What one mounted pager and its header strip share. A new one starts on the
 * current page whenever the pages are laid out anew, rotation included, so the
 * strip and the list always count from the same offset.
 */
function useMountedPager(position: PagePosition, pageWidth: number) {
  const key = `${position.revision}:${pageWidth}`;
  const [mounted, setMounted] = useState(() => mountPager(key));
  function mountPager(nextKey: string) {
    return {
      key: nextKey,
      openedIndex: position.index,
      scrollX: new Animated.Value(pageOffset(position.index, pageWidth)),
    };
  }
  if (mounted.key === key) return mounted;
  const next = mountPager(key);
  setMounted(next);
  return next;
}

function notice(failed: boolean, externalFailed: boolean): string | null {
  if (failed) return "Could not reload the calendar.";
  if (externalFailed) return "Could not load external calendars.";
  return null;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: "row" },
});
