# Circadium brand assets

Source of truth for the Circadium logo, icons and loader. Read this before touching any logo, favicon, app icon or loading state.

Circadium is a constraints-based auto-scheduling app for busy or overwhelmed people who want to put values ahead of busy work.

## The mark: "Unfold"

A six-circle flower drawn in pure black and white.

- **Idea:** some flowers open by day and close at night on their own internal clock; that behaviour is where the word "circadian" comes from. The mark is that flower, and the loader opens and closes it.
- **Construction (100 × 100 grid, centre 50,50):** six circles of radius 22, centred 22 from the middle at 12, 2, 4, 6, 8 and 10 o'clock, so every circle passes through the centre. Fill with the even-odd rule. This gives six outer lobes and six inner petals, twelve in all.
- **Colour:** black (#000) and white (#fff) only. No tints, gradients or outlines.
- **Symmetry:** six-fold. Any multiple of 60° rotation lands on itself.

## Files

| File | Use |
| --- | --- |
| `logo/circadium-mark.svg` | The flower, `fill="currentColor"`. Inline it so it takes the text colour. |
| `mark.ts` | The same flower as path data for code that draws it inline, plus the coin in one colour (the disc with the flower cut out). |
| `logo/circadium-mark-black.svg`, `-white.svg` | Fixed-colour versions for `<img>` use. |
| `logo/circadium-coin.svg` | Primary lockup: white flower on a black disc. |
| `logo/circadium-coin-inverse.svg` | Black flower on a white disc, for dark backgrounds. |
| `logo/circadium-coin-dimpled.svg` | **Alternate, not for icons.** See below. |
| `icons/favicon.svg`, `favicon-32.png` | Browser favicon (the coin). |
| `icons/favicon.ico` | `favicon-32.png` in an ICO container, for browsers and tools that ask for `/favicon.ico`. |
| `icons/icon-512.png` | Large coin icon (PWA manifest, social). |
| `icons/app-icon.svg`, `app-icon-1024.png`, `apple-touch-icon.png` | Square app icon: black flower on full-bleed white. The OS rounds the corners; do not pre-round. |
| `loader/circadium-loader.css`, `circadium-loader.html` | The loading animation (plain HTML + CSS, no JS). |
| `loader/demo.html` | Open in a browser to see the loader on black and on white. |

## The coin

- Round disc with the flower centred at **93.75%** of the disc's diameter (the flower's 100-unit box scaled by 0.9375). The lobes reach 82.5% of the disc's radius.
- This is the default wherever the logo needs a filled background: favicon, avatar, social image.

### Dimpled coin (kept as an option)

- Decision: **not used as an icon.** Keep the file; use only if explicitly asked.
- Shape: six circular arcs of radius 29.72 meeting at sharp inward notches. Notches sit at radius 45.5 (of 50) at 12, 2, 4, 6, 8 and 10 o'clock, each lined up with the tip of an outer lobe.

## The loader

One cycle is 5 seconds, `ease-in-out`, looping.

- **Open and close:** the six outer circles slide from 7.92 to 22 units from the centre and back. Closed is the start and end of the cycle; fully open (the static mark) is the midpoint.
- **Inner flower:** while closed, a second, smaller six-petal flower fills the gap in the middle. It is rotated 30° from the outer one, scales from 0.382 down to 0 as the outer flower opens, and is clipped to the exact shape of the gap, so no hole ever shows.
- **Turn:** the whole thing rotates 60° per cycle, eased, so the loop is seamless.
- **Sync:** everything reads one animated CSS variable, `--circadium-u` (0 closed, 1 open), registered with `@property`. Do not split it into separate animations; they drift.
- **Theme:** set `--circadium-loader-bg` to `#000` (white flower) or `#fff` (black flower). It must be pure black or pure white because the petals use `mix-blend-mode: difference`.
- **Size:** set `--circadium-loader-size` (default 64px).
- **Reduced motion:** with `prefers-reduced-motion: reduce` it shows the static open flower.
- **Browser support:** needs `@property` (Chrome and Edge 85+, Safari 16.4+, Firefox 128+). Older browsers show the motion jumping between states.

Usage:

```html
<link rel="stylesheet" href="brand/loader/circadium-loader.css">
<!-- paste the markup from loader/circadium-loader.html -->
```

## Rules

- Do not redraw, recolour, outline, stretch or add effects to the mark.
- Do not rotate the static mark off its upright position (a lobe at 12 o'clock).
- Keep clear space around the mark of at least a quarter of its width.
- Use the coin, not the bare flower, below 24px.

## Open items

- **Small-size cut:** at 16px the centre of the flower gets busy. A simplified favicon drawing (same silhouette, less interior detail) has not been made yet. Until it exists, `favicon.svg` is the full coin.
- **Wordmark:** no typeface has been chosen. Space Grotesk 600 was used as a placeholder in the exploration only.
- **Colour:** the brand is black and white so far; no accent colour has been decided.

## Where it is wired

The web app (`client/web/`):

- `components/ui/Logo` draws the mark inline from `mark.ts` in the text colour, and the coin below 24px.
- `components/ui/Loader` renders the loader markup and imports `@circadium/shared/brand/loader/circadium-loader.css`. Every loading state uses it, including the full-screen `AppLoadingScreen`.
- `components/landing/VectorField` puts a flower on the tip of every stem in the landing-page field. The Canvas 2D renderer (phones, and browsers without WebGL) draws the flat mark from `mark.ts`. The WebGL renderer (desktop) draws the mark as a 3D mesh built up into a dome, with the tips of all three layers on one half sphere centred on the top of the stem. The outer row is the mark's six lobes (without its inner petals), cupped only slightly; each piece is creased along its axis so it catches the light. Inside it, the same lobes turned 30° (so they sit over the outer row's gaps) are drawn in and steepened until their tips reach higher up the dome, and larger copies of the mark's inner petals stand up from a small ring round the centre, their tips near the top. The added layers are a deliberate exception to the "do not redraw" rule, for decoration only; never use it as the logo.
- `app/favicon.ico`, `app/icon.svg` (from `favicon.svg`) and `app/apple-icon.png` (from `apple-touch-icon.png`) are **copies**. Next.js serves icons only from inside the app, so copy them again when an icon here changes.

Design exploration (all rounds, including rejected directions): https://claude.ai/code/artifact/36414d61-d16d-482d-9142-7189debd0586
