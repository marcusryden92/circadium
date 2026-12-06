// Limits value to [min, max]. When min exceeds max the result is min.
export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
