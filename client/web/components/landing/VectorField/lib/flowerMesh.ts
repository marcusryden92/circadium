// The mark as a mesh for the WebGL field, built up into a dome: three layers
// whose tips all lie on one half sphere, centred on the top of the stem.
// - The outer row is the mark's six outer lobes, cut from the arcs of the six
//   circles in BRAND.md and cupped only slightly. The mark's thin inner
//   petals are left out of both rows: with the standing petals over them the
//   flower read as cluttered. The outer lobe tips set the dome's radius.
// - An inner row: the same lobes turned half a lobe, so each sits over a gap
//   in the outer row, drawn in toward the centre and steepened until its tips
//   reach higher up the dome.
// - Standing petals: larger copies of the mark's inner petals rising from a
//   small ring round the centre, their tips near the top of the dome.
// The two rows rise as height fields over the face (each half piece is one
// flat facet, creased along its axis), so neither overlaps itself; the
// standing petals are flat pieces turned up. The renderer shades each face by
// its own plane.
//
// Units: the mark's 100-unit box mapped to [-1, 1]; z points up the stem.
// Lobes point at 30 degrees plus multiples of 60 from x, where the Canvas 2D
// sprite puts them, so both renderers twist a flower the same way.

// The circles' radius, which is also their centres' distance from the middle.
const R = 0.44;
// In a lobe's frame (along its axis, across it), the circles either side of
// it are centred at (R / 2, +SIDE) and (R / 2, -SIDE).
const SIDE = (R * Math.sqrt(3)) / 2;

// The outer row's height gained per unit along a piece's axis, inside the
// inner petals and beyond them; and per unit across it, which creases each
// piece along its axis.
const INNER_RISE = 0.15;
const LOBE_RISE = 0.55;
const FOLD = 0.2;

// The dome passes through the outer row's lobe tips.
const TIP_HEIGHT = R * (INNER_RISE + LOBE_RISE);
const DOME = Math.hypot(2 * R, TIP_HEIGHT);
const OUTER_ELEVATION = Math.atan2(TIP_HEIGHT, 2 * R);

// How far up the dome, as an angle from the face seen from the top of the
// stem, the inner row's tips and the standing petals' tips reach.
const ROW_ELEVATION = (42 * Math.PI) / 180;
const STANDING_ELEVATION = (65 * Math.PI) / 180;

// The standing petals rise from a ring this far out: from much closer in,
// neighbours cut through each other near their bases. Their crease, per unit
// across, pulls their edges toward the centre.
const STANDING_RING = 0.12;
const STANDING_CREASE = 0.18;

// Samples per side of an inner petal, and across half a lobe.
const PETAL_SEGMENTS = 4;
const LOBE_SEGMENTS = 4;

export const FLOWER_VERTEX_FLOATS = 3;

type Point = readonly [along: number, across: number];
// Where a point of a piece goes, given the piece's axis (dx, dy); across is
// signed, so the mirrored half lands on the other side.
type Placement = (
  along: number,
  across: number,
  dx: number,
  dy: number,
) => [number, number, number];

// Triangles between two rows of points, skipping any that collapse where a
// piece narrows to a point.
function strip(a: Point[], b: Point[], into: Point[]): void {
  const add = (p: Point, q: Point, r: Point) => {
    const area = (q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1]);
    if (Math.abs(area) > 1e-10) into.push(p, q, r);
  };
  for (let m = 0; m + 1 < a.length; m++) {
    add(a[m], b[m], b[m + 1]);
    add(a[m], b[m + 1], a[m + 1]);
  }
}

// The outer row's height field, drawn in toward the centre by scale and
// steepened by steepness. Height rises linearly on each half of each piece,
// so every half stays flat.
function row(scale: number, steepness: number): Placement {
  return (along, across, dx, dy) => [
    scale * (dx * along - dy * across),
    scale * (dy * along + dx * across),
    scale *
      steepness *
      (INNER_RISE * Math.min(along, R) +
        LOBE_RISE * Math.max(along - R, 0) +
        FOLD * Math.abs(across)),
  ];
}

export function buildFlowerMesh(): Float32Array {
  // The inner petal is the lens where the circles either side of the lobe
  // overlap, from the middle to (R, 0); its +across edge is an arc of the
  // circle centred at (R / 2, -SIDE). Rows run across it from the midrib.
  const petalRows: Point[][] = [];
  for (let i = 0; i <= PETAL_SEGMENTS; i++) {
    const b = (Math.PI / 3) * (i / PETAL_SEGMENTS - 0.5);
    const along = R / 2 + R * Math.sin(b);
    petalRows.push([
      [along, 0],
      [along, R * Math.cos(b) - SIDE],
    ]);
  }

  // The lobe is its own circle (centred at (R, 0)) outside its neighbours.
  // Its +across half runs from the notch at (R, 0) to the tip it shares with
  // the next lobe, (1.5 R, SIDE). Each column pairs a point on the inner edge
  // (the neighbour centred at (R / 2, SIDE)) with the outer edge's point at
  // the same distance across, spaced evenly around the outer arc.
  const lobeColumns: Point[][] = [];
  for (let j = 0; j <= LOBE_SEGMENTS; j++) {
    const f = (Math.PI / 3) * (j / LOBE_SEGMENTS);
    const across = R * Math.sin(f);
    lobeColumns.push([
      [R / 2 + Math.sqrt(R * R - (across - SIDE) ** 2), across],
      [R + R * Math.cos(f), across],
    ]);
  }

  // The +across half of a petal and of a lobe, as triangles.
  const petalHalf: Point[] = [];
  for (let i = 0; i < PETAL_SEGMENTS; i++) {
    strip(petalRows[i], petalRows[i + 1], petalHalf);
  }
  const lobeHalf: Point[] = [];
  for (let j = 0; j < LOBE_SEGMENTS; j++) {
    strip(lobeColumns[j], lobeColumns[j + 1], lobeHalf);
  }

  const outer = row(1, 1);
  // Scaling the outer row's lobe tip, (2R, TIP_HEIGHT), by these lands it on
  // the dome at ROW_ELEVATION.
  const inner = row(
    (DOME * Math.cos(ROW_ELEVATION)) / (2 * R),
    Math.tan(ROW_ELEVATION) / Math.tan(OUTER_ELEVATION),
  );

  // A standing petal's base sits on the outer row's midrib at the ring; its
  // size and angle carry its tip from there to the dome at STANDING_ELEVATION.
  const baseZ = INNER_RISE * STANDING_RING;
  const rise = DOME * Math.sin(STANDING_ELEVATION) - baseZ;
  const reach = DOME * Math.cos(STANDING_ELEVATION) - STANDING_RING;
  const standingScale = Math.hypot(reach, rise) / R;
  const cosStand = reach / Math.hypot(reach, rise);
  const sinStand = rise / Math.hypot(reach, rise);
  const standing: Placement = (along, across, dx, dy) => {
    const a = along * standingScale;
    const s = across * standingScale;
    const crease = STANDING_CREASE * Math.abs(s);
    const out = STANDING_RING + a * cosStand - crease * sinStand;
    return [
      dx * out - dy * s,
      dy * out + dx * s,
      baseZ + a * sinStand + crease * cosStand,
    ];
  };

  const out: number[] = [];
  const emit = (angle: number, half: Point[], place: Placement) => {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    for (const mirror of [1, -1]) {
      for (const [along, across] of half) {
        out.push(...place(along, across * mirror, dx, dy));
      }
    }
  };
  for (let k = 0; k < 6; k++) {
    const axis = ((k + 0.5) * Math.PI) / 3;
    emit(axis, lobeHalf, outer);
    emit(axis + Math.PI / 6, lobeHalf, inner);
    emit(axis, petalHalf, standing);
  }

  return new Float32Array(out);
}
