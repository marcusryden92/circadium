# Landing VectorField — Handoff

The landing-page field (stems swaying in waves, a flower on each tip) was ported from
Canvas 2D to WebGL with 3D flowers, and the flower mesh has been through several design
rounds with the user. All of it is **uncommitted on `staging`**.

- **Status:** `npx eslint components/landing/VectorField` and `npx tsc --noEmit` (from
  `client/web/`) pass. Nothing is committed; commit only when the user asks.
- **Last browser check:** only the WebGL port itself (headless Chrome against the dev
  server, desktop and phone widths). Everything after it (the logo-shaped mesh, the
  dome, scatter, the tuning panel) has been checked only in CPU renders of the mesh,
  **never on the page**. Do that first.
- **Waiting on:** the user's reaction to the dome flower (section 3).

---

## 1. Files

All under `client/web/components/landing/VectorField/`.

| File | State | What it is |
| --- | --- | --- |
| `lib/field.ts` | new | The simulation, shared by both renderers: waves, noise, mouse push, bend, colours, per-stem scatter. Runs only for the stems the camera can see. |
| `lib/webgl.ts` | new | Desktop renderer: background, stems as quads, flowers as one instanced mesh; three draw calls per frame. Light is `LIGHT` / `AMBIENT` / `DIFFUSE`. |
| `lib/canvas2d.ts` | new | Phone renderer, also used without WebGL or after a lost context: the flat mark as sprites. |
| `lib/flowerMesh.ts` | new | The 3D flower (section 3). |
| `lib/render.ts` | deleted | The old Canvas 2D renderer, replaced by the three above. |
| `useCanvas.ts` | changed | Picks the renderer (the app's `media.mobile` breakpoint, checked once at load), swaps to Canvas 2D on context loss with a fresh canvas, pauses while out of view. |
| `projection.ts`, `types.ts`, `defaults.ts` | changed | Dots and net options removed (nothing used them). Added `showFlowers`, `flowerSize`, `flowerShare`, `flowerTilt`, `flowerColor`, `scatter`. |
| `index.tsx`, `VectorField.css.ts` | changed | **The temporary tuning panel** (section 2). |

Docs already updated: `client/web/CLAUDE.md` (landing row of the directory map) and
`client/shared/src/brand/BRAND.md` line 82, which records the 3D flower as a deliberate,
decoration-only exception to "do not redraw the mark". Keep that line in step with the mesh.

The field is used in three places: the hero in `app/page.tsx`, the closing section in
`app/page.tsx` (its own speed and density settings), and `app/auth/layout.tsx`.

## 2. The temporary tuning panel — remove only when told

A small overlay (petal colour picker, "Brightness" = `flowerBrightness`, "Randomness" =
`scatter`, "Max lean" = `bend`)
writes straight into `sceneRef.current.G`, which the loop reads every frame. The user
wanted it only to choose values, then "deactivate it permanently in the code". **Do not
remove or hide it until the user says so.** When I removed it after they gave values,
they objected ("I didnt say hide the panel").

It currently shows on **every** field instance, the auth pages included, so it must be
removed before any commit that ships.

To remove it:
- `index.tsx`: return just `<div ref={hostRef} className={host} aria-hidden />`, drop
  `useState`, `tuning` and `tune`, and import only `useRef` and `host`.
- `VectorField.css.ts`: delete the `tuningPanel` style and the `radii, space` import.

The values the user picked are already the defaults: `flowerColor: "#fe8ba2"` (was
`#fbe1e6`), `flowerBrightness: 1.25` (multiplies the WebGL flower's shading; the 2D sprite
is unlit), `bend: 30` (was 60), `scatter: 0.4`.

## 3. The flower mesh, and how it got here

Current design (`flowerMesh.ts`): three layers whose tips lie on one **half sphere centred
on the stem top**, so seen from the side the tips trace a half circle.

- **Outer row:** the mark's six lobes only (the thin inner petals were removed from both
  rows on 2026-12-08, the user found the flower cluttered), cupped slightly, as a height field: `INNER_RISE` 0.15, `LOBE_RISE` 0.55, `FOLD` 0.2.
  From above it is the logo. Its lobe tips set the dome (radius 0.932, 19° up).
- **Inner row:** the same height field turned 30° (lobes over the outer gaps), scaled in
  and steepened so its tips land on the dome at `ROW_ELEVATION` (42°).
- **Standing petals:** larger copies of the thin inner petals, flat and turned up, rising
  from a ring of radius `STANDING_RING` (0.12) on the outer midribs, tips on the dome at
  `STANDING_ELEVATION` (65°). With the ring at 0.08, neighbouring petals already cut
  through each other near their bases.
- 720 vertices per flower. Each half piece is one flat facet. No layer intersects
  another (checked triangle by triangle).

What the user asked for along the way, so it isn't undone:
1. Make the mesh look like the logo in `client/shared/src/brand` (an earlier version
   had narrower pinwheel petals).
2. The WebGL flower follows the stem's full lean. `flowerTilt` (0.3) now applies only to
   the flat Canvas 2D sprite, which would otherwise be seen edge-on.
3. Add standing "pistils" (copies of the logo's inner petals), then make them bigger.
4. Add an inner row turned by half a lobe. They later asked for it at the same size as
   the outer row; the dome now draws it in, so that request is superseded.
5. "More a half sphere": I first built a bowl (the lobes curving up to vertical). That
   was wrong. They meant the outer row stays nearly flat and the **tips** of all layers
   trace the half circle. That is the current design.

The user likes to see renders of the flower in the chat. They're easy to make: Node 26
imports `flowerMesh.ts` directly, so a small script can rasterize the triangles with the
shader's lighting (petal `#fe8ba2` at brightness 1.25, background `#16142a`) and write a PNG. The scripts
from this session were in the temp scratchpad and may be gone.

## 4. Open items

- Check it on the page (`pnpm dev` from `client/`, landing page at desktop width), and
  compare with phone width to confirm the Canvas 2D fallback still looks right.
- Performance: about 1,500 visible flowers × 720 vertices ≈ 1.1M vertices per frame.
  This should be fine on a desktop GPU but hasn't been measured on real hardware.
- Wait for the user to remove the panel (section 2), then commit when asked. Write
  commit messages to a file and use `git commit -F`.
- Not ours: the dev server reports a hydration warning about the `<body>` style in
  `app/layout.tsx`. It was there before this work.
