// Design tokens as plain values, for renderers that have no CSS. Every color is
// one that React Native parses; web's CSS-only tokens (shadows, glass, fonts)
// have no counterpart here. Web still declares its own copies in lib/theme,
// and a web test fails when the two drift apart.

export type ThemeTokens = {
  paper: string;
  ink: string;
  inkSoft: string;
  muted: string;
  rule: string;
  textOnAccent: string;
  tileFill: string;
  surface: Record<"canvas" | "sidebar" | "content" | "modal", string>;
  interactive: Record<"hoverFill" | "selectedFill", string>;
  accent: Record<"primary" | "now" | "done" | "secondary", string>;
  status: Record<"success" | "warning" | "error" | "info", string>;
  swatches: Record<
    "blue" | "green" | "violet" | "indigo" | "cyan" | "amber" | "rose" | "teal",
    string
  >;
};

export const light: ThemeTokens = {
  paper: "#f2efea",
  ink: "#16142a",
  inkSoft: "#3c3a52",
  muted: "#7a7890",
  rule: "rgba(22,20,42,0.12)",
  textOnAccent: "#ffffff",
  tileFill: "#f2efea",
  surface: {
    canvas: "hsl(37, 20%, 90%)",
    sidebar: "hsl(37, 20%, 93%)",
    content: "hsl(37, 20%, 96%)",
    modal: "rgba(255,255,255,0.80)",
  },
  interactive: {
    hoverFill: "rgba(22,20,42,0.07)",
    selectedFill: "rgba(22,20,42,0.12)",
  },
  accent: {
    primary: "#3b82f6",
    now: "#6366f1",
    done: "#8b5cf6",
    secondary: "#6366f1",
  },
  status: {
    success: "#22c55e",
    warning: "#f59e0b",
    error: "#ef4444",
    info: "#3b82f6",
  },
  swatches: {
    blue: "#3b82f6",
    green: "#22c55e",
    violet: "#8b5cf6",
    indigo: "#6366f1",
    cyan: "#06b6d4",
    amber: "#f59e0b",
    rose: "#f43f5e",
    teal: "#14b8a6",
  },
};

export const dark: ThemeTokens = {
  paper: "#12141a",
  ink: "#e6e8ec",
  inkSoft: "rgba(230,232,236,0.65)",
  muted: "rgba(230,232,236,0.42)",
  rule: "rgba(230,232,236,0.10)",
  textOnAccent: "#ffffff",
  tileFill: "#1c1f27",
  surface: {
    canvas: "hsl(225, 10%, 10%)",
    sidebar: "hsl(225, 10%, 15%)",
    content: "hsl(225, 10%, 20%)",
    // A color-mix on web, which React Native cannot parse.
    modal: "hsla(225, 10%, 30%, 0.8)",
  },
  interactive: {
    hoverFill: "rgba(230,232,236,0.07)",
    selectedFill: "rgba(230,232,236,0.12)",
  },
  accent: {
    primary: "#60a5fa",
    now: "#818cf8",
    done: "#a78bfa",
    secondary: "#818cf8",
  },
  status: {
    success: "#34d399",
    warning: "#fbbf24",
    error: "#f87171",
    info: "#60a5fa",
  },
  swatches: {
    blue: "#60a5fa",
    green: "#34d399",
    violet: "#a78bfa",
    indigo: "#818cf8",
    cyan: "#22d3ee",
    amber: "#fbbf24",
    rose: "#fb7185",
    teal: "#2dd4bf",
  },
};

export const space = {
  none: 0,
  px: 1,
  "0.5": 2,
  "1": 4,
  "1.5": 6,
  "2": 8,
  "2.5": 10,
  "3": 12,
  "3.5": 14,
  "4": 16,
  "4.5": 18,
  "5": 20,
  "6": 24,
  "7": 28,
  "8": 32,
  "10": 40,
  "12": 48,
  "14": 56,
  "16": 64,
  "20": 80,
  "21": 88,
  "22": 96,
  "23": 104,
} as const;

export const radii = {
  none: 0,
  xs: 6,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  "2xl": 24,
  "3xl": 30,
  "sm+2": 10,
  "md+2": 14,
  "lg+2": 18,
  "xl+2": 22,
  pill: 999,
} as const;

export const borderWidth = {
  none: 0,
  hairline: 1,
  medium: 2,
  thick: 3,
} as const;

export const colorMixAlpha = {
  subtleFill: 10, // soft category fills, alt-row hovers
  lightFill: 14, // badge backgrounds, gentle category tints, status accents
  hoverFill: 22, // drag/hover scrims, focused-emphasis fills
  selectedFill: 28, // selected/focused tile fills
  alertFill: 78, // travel-alert color saturation
  denseFill: 94, // event tile fills (near-opaque)
} as const;
