"use client";

import { vars } from "@/components/ui";
import { arrowPath, ERROR_DASH } from "../../_lib/graphModel";
import { legendItem } from "./GraphLegend.css";

function LegendSwatch({
  dashed,
  arrow,
  color,
  opacity,
}: {
  dashed?: boolean;
  arrow?: boolean;
  color: string;
  opacity?: number;
}) {
  return (
    <svg width={26} height={10} aria-hidden>
      <line
        x1={0}
        y1={5}
        x2={arrow ? 18 : 26}
        y2={5}
        style={{
          stroke: color,
          strokeOpacity: opacity ?? 1,
          strokeWidth: 1.5,
          strokeDasharray: dashed ? ERROR_DASH : undefined,
        }}
      />
      {arrow && (
        <path
          d={arrowPath(25, 5)}
          style={{ fill: color, fillOpacity: opacity ?? 1 }}
        />
      )}
    </svg>
  );
}

export function GraphLegend() {
  return (
    <>
      <span className={legendItem}>
        <LegendSwatch color={vars.muted} arrow opacity={0.75} />
        dependency
      </span>
      <span className={legendItem}>
        <LegendSwatch color={vars.status.error} dashed arrow opacity={0.8} />
        out of order
      </span>
    </>
  );
}

// The touch gestures, for the legend row and the mobile settings sheet.
export function GraphTouchHint() {
  return <>Drag to pan · Pinch to zoom · Tap to inspect · Hold to reorder</>;
}
