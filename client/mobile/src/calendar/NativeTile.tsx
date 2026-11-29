import type { TileBox } from "@circadium/shared/calendar-core/grid";
import type { CalendarEvent } from "@circadium/shared/calendar-core/model";
import type { EventTier } from "@circadium/shared/calendar-core/eventTier";
import { radii, space, type ThemeTokens } from "@circadium/shared/theme/tokens";
import { memo } from "react";
import {
  StyleSheet,
  Text,
  View,
  type DimensionValue,
  type ViewStyle,
} from "react-native";
import { nativeTileStyle, type TileEdge } from "@/calendar/nativeTileStyle";
import { tileLabel, tileText } from "@/calendar/tileText";

const BOTTOM_GAP = 1;

export const NativeTile = memo(function NativeTile({
  event,
  box,
  eventsWidth,
  tokens,
}: {
  event: CalendarEvent;
  box: TileBox;
  eventsWidth: number;
  tokens: ThemeTokens;
}) {
  const look = nativeTileStyle(event, tokens);
  const height = box.height - BOTTOM_GAP;
  const width = eventsWidth * (1 - (box.left + box.right) / 100);
  const text = tileText(event, { width, height });
  const compact = text.tier === "compact";
  return (
    <View
      accessible
      accessibilityLabel={tileLabel(event)}
      style={[
        styles.tile,
        padding[text.tier],
        {
          top: box.top,
          height,
          left: percent(box.left),
          right: percent(box.right),
          zIndex: box.zIndex,
          backgroundColor: look.fill,
          opacity: look.opacity,
        },
        look.border && {
          borderWidth: look.border.width,
          borderColor: look.border.color,
          borderStyle: look.border.style,
        },
      ]}
    >
      {text.title !== null && (
        <Text
          allowFontScaling={false}
          numberOfLines={1}
          style={[
            styles.title,
            compact && styles.compactTitle,
            { color: look.text },
            look.italic && styles.italic,
          ]}
        >
          {text.title}
        </Text>
      )}
      {text.time !== null && (
        <Text
          allowFontScaling={false}
          numberOfLines={1}
          style={[styles.time, { color: look.timeText }]}
        >
          {text.time}
        </Text>
      )}
      <TileEdges edges={look.edges} />
    </View>
  );
});

/** Single-sided lines as Views: a one-sided border breaks on rounded corners. */
export function TileEdges({ edges }: { edges: TileEdge[] }) {
  return edges.map((edge) => (
    <View key={edge.side} style={edgeStyle(edge)} />
  ));
}

function edgeStyle({ side, width, color }: TileEdge): ViewStyle {
  const line: ViewStyle = { position: "absolute", backgroundColor: color };
  if (side === "left") return { ...line, left: 0, top: 0, bottom: 0, width };
  return { ...line, left: 0, right: 0, [side]: 0, height: width };
}

function percent(value: number): DimensionValue {
  return `${value}%`;
}

const styles = StyleSheet.create({
  tile: {
    borderRadius: radii.sm,
    gap: space["0.5"],
    overflow: "hidden",
    position: "absolute",
  },
  title: { fontSize: 11.5, fontWeight: "500" },
  compactTitle: { fontSize: 10, lineHeight: 12 },
  italic: { fontStyle: "italic" },
  time: { fontSize: 10, fontVariant: ["tabular-nums"], fontWeight: "500" },
});

const padding = StyleSheet.create<Record<EventTier, ViewStyle>>({
  tiny: { paddingHorizontal: space["1"] },
  compact: { paddingHorizontal: space["2"], paddingVertical: space.px },
  regular: { paddingHorizontal: space["2.5"], paddingVertical: space["1.5"] },
});
