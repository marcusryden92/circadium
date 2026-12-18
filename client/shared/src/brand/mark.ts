// The mark as path data, for clients that draw it inline (web SVG,
// react-native-svg) so it can take the surrounding text colour. Same geometry
// as logo/circadium-mark.svg; BRAND.md has the construction and the rules.
// Both paths fill with the even-odd rule.

export const MARK_VIEWBOX = "0 0 100 100";

export const MARK_PATH =
  "M28.00 28.00a22.00 22.00 0 1 0 44.00 0a22.00 22.00 0 1 0 -44.00 0Z" +
  "M47.05 39.00a22.00 22.00 0 1 0 44.00 0a22.00 22.00 0 1 0 -44.00 0Z" +
  "M47.05 61.00a22.00 22.00 0 1 0 44.00 0a22.00 22.00 0 1 0 -44.00 0Z" +
  "M28.00 72.00a22.00 22.00 0 1 0 44.00 0a22.00 22.00 0 1 0 -44.00 0Z" +
  "M8.95 61.00a22.00 22.00 0 1 0 44.00 0a22.00 22.00 0 1 0 -44.00 0Z" +
  "M8.95 39.00a22.00 22.00 0 1 0 44.00 0a22.00 22.00 0 1 0 -44.00 0Z";

// The coin draws the flower at 93.75% of the disc, scaled about the centre.
export const COIN_MARK_TRANSFORM =
  "translate(50 50) scale(0.9375) translate(-50 -50)";

// The coin in a single colour: the disc with the flower cut out, so whatever
// is behind shows where the two-colour coin is white. One path, because the
// even-odd rule only cuts across subpaths of the same path. It takes
// COIN_MARK_TRANSFORM, so the disc is written in the flower's units: radius
// 50 / 0.9375.
export const COIN_PATH =
  "M-3.3333 50a53.3333 53.3333 0 1 0 106.6667 0" +
  "a53.3333 53.3333 0 1 0 -106.6667 0Z" +
  MARK_PATH;
