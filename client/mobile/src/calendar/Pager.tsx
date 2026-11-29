import type { ThemeTokens } from "@circadium/shared/theme/tokens";
import { memo, useCallback, useMemo } from "react";
import {
  Animated,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { DayPage } from "@/calendar/DayPage";
import { GRID_HEIGHT, type GridMetrics } from "@/calendar/gridMetrics";
import {
  PAGE_COUNT,
  PAGES_EACH_SIDE,
  pageIndexAt,
  pageRange,
  type PagePosition,
} from "@/calendar/paging";
import type { CalendarSource } from "@/calendar/useCalendarSource";

const PAGE_INDEXES = Array.from(
  { length: PAGE_COUNT },
  (_, page) => page - PAGES_EACH_SIDE,
);

type PageContext = {
  source: CalendarSource;
  view: PagePosition["view"];
  anchor: Date;
  metrics: GridMetrics;
  today: Date;
  tokens: ThemeTokens;
};

/**
 * The horizontal pages. Width and opening page are fixed for its lifetime: a
 * caller that changes either mounts a new one.
 */
export const Pager = memo(function Pager({
  openedIndex,
  scrollX,
  onIndex,
  source,
  view,
  anchor,
  metrics,
  today,
  tokens,
}: PageContext & {
  openedIndex: number;
  scrollX: Animated.Value;
  onIndex: (index: number) => void;
}) {
  const { pageWidth } = metrics;
  const onScroll = useMemo(
    () =>
      Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], {
        useNativeDriver: true,
        listener: (event: NativeSyntheticEvent<NativeScrollEvent>) =>
          onIndex(pageIndexAt(event.nativeEvent.contentOffset.x, pageWidth)),
      }),
    [scrollX, onIndex, pageWidth],
  );
  const renderPage = useCallback(
    ({ item }: { item: number }) => (
      <Page
        anchor={anchor}
        index={item}
        metrics={metrics}
        source={source}
        today={today}
        tokens={tokens}
        view={view}
      />
    ),
    [anchor, metrics, source, today, tokens, view],
  );
  return (
    <Animated.FlatList
      data={PAGE_INDEXES}
      directionalLockEnabled
      getItemLayout={(_, index) => ({
        index,
        length: pageWidth,
        offset: index * pageWidth,
      })}
      horizontal
      initialNumToRender={1}
      initialScrollIndex={openedIndex + PAGES_EACH_SIDE}
      keyExtractor={String}
      onScroll={onScroll}
      pagingEnabled
      renderItem={renderPage}
      scrollEventThrottle={16}
      showsHorizontalScrollIndicator={false}
      testID="pager"
      style={{ flexGrow: 0, width: pageWidth, height: GRID_HEIGHT }}
      windowSize={3}
    />
  );
});

const Page = memo(function Page({
  index,
  view,
  anchor,
  source,
  metrics,
  today,
  tokens,
}: PageContext & { index: number }) {
  const { weekStartDay } = source;
  const range = useMemo(
    () => pageRange(view, anchor, weekStartDay, index),
    [view, anchor, weekStartDay, index],
  );
  return (
    <DayPage
      metrics={metrics}
      range={range}
      source={source}
      today={today}
      tokens={tokens}
    />
  );
});
