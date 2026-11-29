import type {
  CalendarEvent,
  PlannerCalendarEvent,
  TravelCalendarEvent,
} from "@circadium/shared/calendar-core/model";
import { EventType, PlannerType } from "@circadium/shared/contracts/enums";
import {
  borderWidth,
  colorMixAlpha,
  type ThemeTokens,
} from "@circadium/shared/theme/tokens";
import {
  mixColor,
  perceivedBrightness,
  shiftLightness,
  usableColor,
} from "@/theme/color";

/** Web's default; the API does not hold the setting. */
export const COMPLETED_COLOR = "#0ebf7e";

const CATEGORY_TINT = 12;
const TIME_STRENGTH = 70;
// Web's numbers for the template border. It shifts lightness in OKLCH; HSL is
// close, not identical.
const BORDER_BRIGHTNESS_PIVOT = 140;
const BORDER_LIGHTNESS_SHIFT = 0.3;

export type TileEdge = {
  side: "top" | "bottom" | "left";
  width: number;
  color: string;
};

export type NativeTileStyle = {
  fill: string;
  border: { width: number; color: string; style: "solid" | "dashed" } | null;
  /** Lines along single sides, drawn inside the tile. */
  edges: TileEdge[];
  text: string;
  timeText: string;
  italic: boolean;
  opacity: number;
};

/**
 * A plan's check-off lives in the occurrence log, never on its row, so a plan's
 * columns say nothing. Every other item is done once both are set.
 */
export function isCompleted(event: PlannerCalendarEvent): boolean {
  const { props } = event;
  if (!props || props.plannerType === PlannerType.plan) return false;
  return Boolean(props.completedStartTime && props.completedEndTime);
}

/** How a tile of each kind looks, in colors React Native can draw. */
export function nativeTileStyle(
  event: CalendarEvent,
  tokens: ThemeTokens,
  completedColor: string = COMPLETED_COLOR,
): NativeTileStyle {
  switch (event.kind) {
    case EventType.planner: {
      const tint = isCompleted(event)
        ? completedColor
        : usableColor(event.color, tokens.accent.primary);
      return {
        ...withText(tokens.textOnAccent),
        fill: mixColor(tint, colorMixAlpha.denseFill),
        edges: trespassEdges(
          event.props?.trespassingStart,
          event.props?.trespassingEnd,
          tokens,
        ),
        italic: true,
      };
    }
    case EventType.template: {
      const tint = usableColor(event.color, tokens.accent.primary);
      return {
        ...withText(tokens.textOnAccent),
        fill: mixColor(tint, colorMixAlpha.denseFill),
        border: {
          width: borderWidth.medium,
          color: templateBorder(tint),
          style: "dashed",
        },
        italic: true,
      };
    }
    case EventType.category:
      return {
        ...withText(tokens.ink),
        fill: mixColor(
          usableColor(event.categoryColor, tokens.accent.primary),
          CATEGORY_TINT,
        ),
        edges: trespassEdges(
          event.trespassingStart,
          event.trespassingEnd,
          tokens,
        ),
      };
    case EventType.travel: {
      const alert = travelAlert(event, tokens);
      if (alert) {
        return {
          ...withText(tokens.textOnAccent),
          fill: mixColor(alert, colorMixAlpha.alertFill),
          border: { width: borderWidth.hairline, color: alert, style: "solid" },
        };
      }
      return {
        ...withText(tokens.ink),
        fill: tokens.tileFill,
        border: {
          width: borderWidth.hairline,
          color: tokens.ink,
          style: "solid",
        },
        italic: true,
      };
    }
    case EventType.external: {
      const accent = usableColor(event.accent, tokens.muted);
      return {
        ...withText(tokens.ink),
        fill: mixColor(
          accent,
          event.busy ? colorMixAlpha.selectedFill : colorMixAlpha.lightFill,
          tokens.paper,
        ),
        edges: [{ side: "left", width: borderWidth.thick, color: accent }],
        italic: !event.busy,
        opacity: event.busy ? 1 : 0.75,
      };
    }
  }
}

function withText(text: string): Omit<NativeTileStyle, "fill"> {
  return {
    border: null,
    edges: [],
    text,
    timeText: mixColor(text, TIME_STRENGTH),
    italic: false,
    opacity: 1,
  };
}

function trespassEdges(
  start: boolean | undefined,
  end: boolean | undefined,
  tokens: ThemeTokens,
): TileEdge[] {
  const line = { width: borderWidth.hairline, color: tokens.status.error };
  const edges: TileEdge[] = [];
  if (start) edges.push({ side: "top", ...line });
  if (end) edges.push({ side: "bottom", ...line });
  return edges;
}

function travelAlert(
  event: TravelCalendarEvent,
  tokens: ThemeTokens,
): string | null {
  if (event.insufficientTravel) return tokens.status.error;
  return event.overconstrained ? tokens.status.warning : null;
}

function templateBorder(tint: string): string {
  const goLighter = perceivedBrightness(tint) < BORDER_BRIGHTNESS_PIVOT;
  return shiftLightness(
    tint,
    goLighter ? BORDER_LIGHTNESS_SHIFT : -BORDER_LIGHTNESS_SHIFT,
  );
}
