"use client";

import { SLIDER_THUMB, track, bar, fill, input } from "./RangeSlider.css";

type RangeSliderProps = {
  value: number;
  min: number;
  max: number;
  step: number | "any";
  onChange: (value: number) => void;
  "aria-label": string;
  disabled?: boolean;
  // Sizes the track (width, flex); the slider itself sets no width.
  className?: string;
};

export function RangeSlider({
  value,
  min,
  max,
  step,
  onChange,
  disabled,
  className,
  "aria-label": ariaLabel,
}: RangeSliderProps) {
  const pct = max > min ? (100 * (value - min)) / (max - min) : 0;
  return (
    <div className={className ? `${track} ${className}` : track}>
      <div className={bar} />
      <div
        className={fill}
        style={{
          width: `calc(${pct}% + ${(SLIDER_THUMB * (50 - pct)) / 100}px)`,
        }}
      />
      <input
        type="range"
        className={input}
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={ariaLabel}
      />
    </div>
  );
}
