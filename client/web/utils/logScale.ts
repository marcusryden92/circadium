import { clamp } from "./clamp";
// A 0..100 slider mapped logarithmically onto [min, max], so each step changes
// the value by the same proportion at both ends of the range. Callers that
// need whole numbers round the result themselves.
export const logSliderToValue = (t: number, min: number, max: number): number =>
  min * Math.pow(max / min, t / 100);

// Inverse of logSliderToValue: the slider position that yields `value`, with
// the value clamped into [min, max] first.
export const valueToLogSlider = (
  value: number,
  min: number,
  max: number,
): number => {
  const clamped = clamp(value, min, max);
  const t = (100 * Math.log(clamped / min)) / Math.log(max / min);
  return clamp(t, 0, 100);
};

// ln(max / min): the log-slider span that pinch deltas are expressed against.
export const logRange = (min: number, max: number): number =>
  Math.log(max / min);
