// React Native has no color-mix and no relative color syntax, so fills that web
// writes in CSS are computed here from the same inputs.

type Rgba = { r: number; g: number; b: number; a: number };

const TRANSPARENT: Rgba = { r: 0, g: 0, b: 0, a: 0 };

const NAMED = new Map<string, Rgba>([
  ["transparent", TRANSPARENT],
  // The engine writes this for a plan that has no color.
  ["black", { r: 0, g: 0, b: 0, a: 1 }],
  ["white", { r: 255, g: 255, b: 255, a: 1 }],
]);

/** Hex, comma-separated rgb()/hsl() and a few names; null for anything else. */
export function parseColor(value: unknown): Rgba | null {
  if (typeof value !== "string") return null;
  const text = value.trim().toLowerCase();
  return NAMED.get(text) ?? parseHex(text) ?? parseFunction(text);
}

/** `color` when it can be drawn with, else `fallback`. */
export function usableColor(color: unknown, fallback: string): string {
  return typeof color === "string" && parseColor(color) ? color : fallback;
}

/** CSS `color-mix(in srgb, color percent%, over)`. */
export function mixColor(
  color: string,
  percent: number,
  over = "transparent",
): string {
  const top = parseColor(color) ?? TRANSPARENT;
  const bottom = parseColor(over) ?? TRANSPARENT;
  const topWeight = (top.a * percent) / 100;
  const bottomWeight = bottom.a * (1 - percent / 100);
  const a = topWeight + bottomWeight;
  if (a === 0) return "transparent";
  const channel = (from: number, to: number) =>
    (from * topWeight + to * bottomWeight) / a;
  return formatColor({
    r: channel(top.r, bottom.r),
    g: channel(top.g, bottom.g),
    b: channel(top.b, bottom.b),
    a,
  });
}

/** Perceived (YIQ) brightness, 0 to 255. */
export function perceivedBrightness(color: string): number {
  const rgb = parseColor(color);
  if (!rgb) return 0;
  return (rgb.r * 299 + rgb.g * 587 + rgb.b * 114) / 1000;
}

/** The same hue and saturation with lightness moved by `delta` (-1 to 1). */
export function shiftLightness(color: string, delta: number): string {
  const rgb = parseColor(color);
  if (!rgb) return color;
  const { h, s, l } = toHsl(rgb);
  const shifted = Math.min(1, Math.max(0, l + delta));
  return formatColor({ ...fromHsl(h, s, shifted), a: rgb.a });
}

function formatColor({ r, g, b, a }: Rgba): string {
  const [red, green, blue] = [r, g, b].map(Math.round);
  // Three decimals absorb the rounding error of mixing two opaque colors.
  const alpha = Number(a.toFixed(3));
  if (alpha >= 1) {
    const hex = [red, green, blue].map((n) => n.toString(16).padStart(2, "0"));
    return `#${hex.join("")}`;
  }
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

function parseHex(text: string): Rgba | null {
  const digits = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(text)?.[1];
  if (!digits) return null;
  const full =
    digits.length === 3 ? digits.replace(/./g, (digit) => digit + digit) : digits;
  const byte = (at: number) => parseInt(full.slice(at, at + 2), 16);
  return { r: byte(0), g: byte(2), b: byte(4), a: 1 };
}

function parseFunction(text: string): Rgba | null {
  const match = /^(rgb|hsl)a?\(([^()]*)\)$/.exec(text);
  if (!match) return null;
  const parts = match[2].split(",").map((part) => parseFloat(part));
  if (parts.length < 3 || parts.length > 4 || parts.some(Number.isNaN)) {
    return null;
  }
  const [first, second, third, a = 1] = parts;
  if (match[1] === "rgb") return { r: first, g: second, b: third, a };
  return { ...fromHsl(first, second / 100, third / 100), a };
}

function toHsl({ r, g, b }: Rgba): { h: number; s: number; l: number } {
  const [red, green, blue] = [r / 255, g / 255, b / 255];
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  let sector: number;
  if (max === red) sector = ((green - blue) / d + 6) % 6;
  else if (max === green) sector = (blue - red) / d + 2;
  else sector = (red - green) / d + 4;
  return { h: sector * 60, s, l };
}

function fromHsl(h: number, s: number, l: number): Omit<Rgba, "a"> {
  const chroma = s * Math.min(l, 1 - l);
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    return 255 * (l - chroma * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return { r: channel(0), g: channel(8), b: channel(4) };
}
