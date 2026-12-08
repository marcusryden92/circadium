import type { ProjectionParams, SceneState } from "../types";
import { FIELD_SIZE } from "../defaults";
import { projectionParams, project3D, screenToGround } from "./projection";
import { simplex2 } from "./noise";
import { clamp } from "@/utils/clamp";

// The simulation both renderers share: waves, mouse push, bend and colour,
// worked out once per frame for the stems the camera can see. The Canvas 2D
// and WebGL renderers only draw what it writes.

export interface MouseState {
  sx: number;
  sy: number;
  active: boolean;
}

// Offsets into one stem's record in FieldFrame.stems: world root and tip,
// screen root and tip, distance fade, stroke alpha and width, colour (0-255),
// the unit bend direction on the ground, the bend angle, the cell index.
export const STEM = {
  root: 0,
  tip: 3,
  screenRoot: 6,
  screenTip: 8,
  fade: 10,
  alpha: 11,
  width: 12,
  color: 13,
  bend: 16,
  bendAngle: 18,
  cell: 19,
} as const;
export const STEM_STRIDE = 20;

// The background gradient is stretched over the whole screen and changes
// slowly, so a coarse grid of its own looks the same as one sample per stem
// at a fraction of the cost.
export const BG_GRID = 48;

// Screen margin, in CSS px, a stem's root may sit outside the canvas and
// still be drawn, so stems leaning in from the edge are not cut off.
const CULL_MARGIN = 50;

// Six-fold symmetry: twisting a flower by up to 60 degrees covers every look.
const MAX_FLOWER_TWIST = Math.PI / 3;

const NOISE_FREQ = 1 / 280;

export interface FieldState {
  steps: number;
  cacheKey: string;
  displacement: Float32Array;
  colors: Uint8Array;
  // Per cell, the domain-warp noise (two values); it depends only on the
  // cell's position, so it is computed once rather than every frame.
  noise: Float32Array;
  // Per cell, the flower's fixed twist (cos, sin) and its bloom draw.
  flowerTwist: Float32Array;
  flowerBloom: Float32Array;
  // Per cell, where its stem stands at full G.scatter: a fixed offset from the
  // grid point, x then y, each -0.5 to 0.5 of the spacing.
  scatter: Float32Array;
  bgNoise: Float32Array;
  bgPixels: Uint8ClampedArray;
  stems: Float32Array;
  t: number;
  lastFrameTime: number;
}

export interface FieldFrame {
  params: ProjectionParams;
  stems: Float32Array;
  stemCount: number;
  // BG_GRID x BG_GRID RGBA, row 0 at the top of the screen; null when the
  // background is the flat bgColor.
  background: Uint8ClampedArray | null;
}

// What useCanvas drives: resize in CSS px plus the device pixel ratio, then
// one draw per frame of what stepField produced.
export interface FieldRenderer {
  resize(W: number, H: number, dpr: number): void;
  draw(scene: SceneState, frame: FieldFrame, fs: FieldState): void;
  dispose(): void;
}

export function createFieldState(): FieldState {
  const bgNoise = new Float32Array(BG_GRID * BG_GRID * 2);
  const bgStep = FIELD_SIZE / (BG_GRID - 1);
  for (let gj = 0; gj < BG_GRID; gj++) {
    for (let gi = 0; gi < BG_GRID; gi++) {
      const k = (gj * BG_GRID + gi) * 2;
      const nxIn = gi * bgStep * NOISE_FREQ;
      const nyIn = gj * bgStep * NOISE_FREQ;
      bgNoise[k] = simplex2(nxIn, nyIn);
      bgNoise[k + 1] = simplex2(nxIn + 100, nyIn + 200);
    }
  }
  return {
    steps: 0,
    cacheKey: "",
    displacement: new Float32Array(0),
    colors: new Uint8Array(0),
    noise: new Float32Array(0),
    flowerTwist: new Float32Array(0),
    flowerBloom: new Float32Array(0),
    scatter: new Float32Array(0),
    bgNoise,
    bgPixels: new Uint8ClampedArray(BG_GRID * BG_GRID * 4),
    stems: new Float32Array(0),
    t: 0,
    lastFrameTime: typeof performance !== "undefined" ? performance.now() : 0,
  };
}

let colorParserCtx: CanvasRenderingContext2D | null = null;
const COLOR_FALLBACK: [number, number, number] = [180, 210, 245];

export function parseCssColor(str: string): [number, number, number] {
  if (!colorParserCtx) {
    const c = document.createElement("canvas");
    c.width = c.height = 1;
    colorParserCtx = c.getContext("2d");
  }
  if (!colorParserCtx) return COLOR_FALLBACK;
  colorParserCtx.fillStyle = "#000";
  colorParserCtx.fillStyle = str;
  const v = colorParserCtx.fillStyle;
  if (v.charCodeAt(0) === 35 && v.length === 7) {
    const n = parseInt(v.slice(1), 16);
    if (!Number.isNaN(n)) return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const m = v.match(/(\d+)\D+(\d+)\D+(\d+)/);
  if (m) return [+m[1], +m[2], +m[3]];
  return COLOR_FALLBACK;
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rN = r / 255;
  const gN = g / 255;
  const bN = b / 255;
  const max = Math.max(rN, gN, bN);
  const min = Math.min(rN, gN, bN);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rN) h = (gN - bN) / d + (gN < bN ? 6 : 0);
    else if (max === gN) h = (bN - rN) / d + 2;
    else h = (rN - gN) / d + 4;
    h *= 60;
  }
  return [h, s * 100, l * 100];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const sN = s / 100;
  const lN = l / 100;
  const a = sN * Math.min(lN, 1 - lN);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return lN - a * Math.max(-1, Math.min(k - 3, Math.min(9 - k, 1)));
  };
  return [
    Math.round(f(0) * 255),
    Math.round(f(8) * 255),
    Math.round(f(4) * 255),
  ];
}

function fillColorField(
  out: Uint8Array,
  steps: number,
  spacing: number,
  baseColor: string,
  hueShift: number,
): void {
  const [sr, sg, sb] = parseCssColor(baseColor);
  const [baseH, baseS, baseL] = rgbToHsl(sr, sg, sb);

  for (let j = 0; j < steps; j++) {
    const Y = j * spacing;
    const sinY1 = Math.sin(Y * 0.004);
    const sinY2 = Math.sin(Y * 0.0058 + 1.3);
    const sinY3 = Math.sin(Y * 0.0046 + 0.9);
    for (let i = 0; i < steps; i++) {
      const X = i * spacing;
      const hueOffset = (Math.sin(X * 0.005) + sinY1) * 0.5 * hueShift;
      const satOffset =
        (Math.sin(X * 0.0042 + 2.1) + sinY2) * 0.5 * hueShift * 0.6;
      const lightOffset =
        (Math.sin(X * 0.0057 + 3.7) + sinY3) * 0.5 * hueShift * 0.15;
      const sOut = clamp(baseS + satOffset, 0, 100);
      const lOut = clamp(baseL + lightOffset, 5, 95);
      const [r, g, b] = hslToRgb(baseH + hueOffset, sOut, lOut);
      const idx = (j * steps + i) * 3;
      out[idx] = r;
      out[idx + 1] = g;
      out[idx + 2] = b;
    }
  }
}

// A stable pseudo-random value in [0, 1) per integer, so each stem keeps its
// own twist and bloom across frames and reloads.
function hash01(n: number): number {
  let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function ensureCaches(
  fs: FieldState,
  steps: number,
  spacing: number,
  strandColor: string,
  hueShift: number,
): void {
  const key = `${steps}|${spacing.toFixed(4)}|${strandColor}|${hueShift}`;
  if (fs.cacheKey === key) return;

  const cells = steps * steps;
  if (fs.steps !== steps) {
    fs.displacement = new Float32Array(cells * 2);
    fs.colors = new Uint8Array(cells * 3);
    fs.noise = new Float32Array(cells * 2);
    fs.flowerTwist = new Float32Array(cells * 2);
    fs.flowerBloom = new Float32Array(cells);
    fs.scatter = new Float32Array(cells * 2);
    for (let c = 0; c < cells; c++) {
      const twist = hash01(c) * MAX_FLOWER_TWIST;
      fs.flowerTwist[c * 2] = Math.cos(twist);
      fs.flowerTwist[c * 2 + 1] = Math.sin(twist);
      fs.flowerBloom[c] = hash01(c + cells);
      fs.scatter[c * 2] = hash01(c + 2 * cells) - 0.5;
      fs.scatter[c * 2 + 1] = hash01(c + 3 * cells) - 0.5;
    }
  } else {
    fs.displacement.fill(0);
  }
  for (let j = 0; j < steps; j++) {
    for (let i = 0; i < steps; i++) {
      const k = (j * steps + i) * 2;
      const nxIn = i * spacing * NOISE_FREQ;
      const nyIn = j * spacing * NOISE_FREQ;
      fs.noise[k] = simplex2(nxIn, nyIn);
      fs.noise[k + 1] = simplex2(nxIn + 100, nyIn + 200);
    }
  }
  fillColorField(fs.colors, steps, spacing, strandColor, hueShift);

  fs.steps = steps;
  fs.cacheKey = key;
}

// The enabled waves reduced to what sampling them needs; rebuilt per frame.
interface WaveSet {
  count: number;
  dx: Float32Array;
  dy: Float32Array;
  amp: Float32Array;
  kx: Float32Array;
  ky: Float32Array;
  phase: Float32Array;
  warp: Float32Array;
  invAmp: number;
}

function waveSet(scene: SceneState, t: number): WaveSet {
  const { G, waves } = scene;
  const enabled = waves.filter((w) => w.enabled);
  const n = enabled.length;
  const set: WaveSet = {
    count: n,
    dx: new Float32Array(n),
    dy: new Float32Array(n),
    amp: new Float32Array(n),
    kx: new Float32Array(n),
    ky: new Float32Array(n),
    phase: new Float32Array(n),
    warp: new Float32Array(n),
    invAmp: 0,
  };
  let totalAmp = 0;
  enabled.forEach((w, wi) => {
    const ang = (w.angle * Math.PI) / 180;
    const k = (2 * Math.PI) / (180 * w.wavelength);
    set.dx[wi] = Math.cos(ang);
    set.dy[wi] = Math.sin(ang);
    set.amp[wi] = w.amp;
    set.kx[wi] = set.dx[wi] * k;
    set.ky[wi] = set.dy[wi] * k;
    set.phase[wi] = w.phase + t * w.speed * G.speed * 1.5;
    set.warp[wi] = G.noise * w.noiseMult;
    totalAmp += w.amp;
  });
  set.invAmp = totalAmp > 0 ? 1 / totalAmp : 0;
  return set;
}

// The wave vector at (X, Y), written to waveOut as [vx, vy].
const waveOut = new Float32Array(2);
function sampleWaves(
  w: WaveSet,
  X: number,
  Y: number,
  nx: number,
  ny: number,
): void {
  let vx = 0;
  let vy = 0;
  for (let wi = 0; wi < w.count; wi++) {
    const warpPhase =
      w.warp[wi] > 0 ? (nx * w.kx[wi] + ny * w.ky[wi]) * w.warp[wi] : 0;
    const a =
      w.amp[wi] * Math.sin(X * w.kx[wi] + Y * w.ky[wi] + w.phase[wi] + warpPhase);
    vx += w.dx[wi] * a;
    vy += w.dy[wi] * a;
  }
  waveOut[0] = vx * w.invAmp;
  waveOut[1] = vy * w.invAmp;
}

function fillBackground(
  fs: FieldState,
  w: WaveSet,
  bgColor: string,
  hueShiftAmt: number,
): void {
  const [br, bgg, bb] = parseCssColor(bgColor);
  const [baseH, baseS, baseL] = rgbToHsl(br, bgg, bb);
  const bgAdvect = 70;
  const bgStep = FIELD_SIZE / (BG_GRID - 1);
  const px = fs.bgPixels;
  for (let gj = 0; gj < BG_GRID; gj++) {
    const Y = gj * bgStep;
    for (let gi = 0; gi < BG_GRID; gi++) {
      const X = gi * bgStep;
      const k = gj * BG_GRID + gi;
      sampleWaves(w, X, Y, fs.bgNoise[k * 2], fs.bgNoise[k * 2 + 1]);
      const bX = X + waveOut[0] * bgAdvect;
      const bY = Y + waveOut[1] * bgAdvect;
      const bD1 = bX + bY;
      const bD2 = bX - bY;
      const hueOffset =
        (Math.sin(bX * 0.005) +
          Math.sin(bY * 0.004) +
          Math.sin(bD1 * 0.0031) +
          Math.sin(bD2 * 0.0037 + 1.7)) *
        0.25 *
        hueShiftAmt;
      const satOffset =
        (Math.sin(bX * 0.0042 + 2.1) +
          Math.sin(bY * 0.0058 + 1.3) +
          Math.sin(bD1 * 0.0036 + 0.4) +
          Math.sin(bD2 * 0.0029 + 2.9)) *
        0.25 *
        hueShiftAmt *
        0.6;
      const lightOffset =
        (Math.sin(bX * 0.0057 + 3.7) +
          Math.sin(bY * 0.0046 + 0.9) +
          Math.sin(bD1 * 0.0033 + 2.2) +
          Math.sin(bD2 * 0.0041 + 0.6)) *
        0.25 *
        hueShiftAmt *
        0.15;
      const s = clamp(baseS + satOffset, 0, 100);
      const l = clamp(baseL + lightOffset, 5, 95);
      const [r, g, b] = hslToRgb(baseH + hueOffset, s, l);
      px[k * 4] = r;
      px[k * 4 + 1] = g;
      px[k * 4 + 2] = b;
      px[k * 4 + 3] = 255;
    }
  }
}

// The range of cells whose roots can project inside the canvas (plus the
// cull margin): the screen corners' rays meet the lowest and highest ground
// the terrain reaches, and every root lies between those two footprints.
// The whole field when the view reaches the horizon.
function visibleCells(
  params: ProjectionParams,
  W: number,
  H: number,
  terrainAmp: number,
  spacing: number,
  steps: number,
): [number, number, number, number] {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const xs = [-CULL_MARGIN, W + CULL_MARGIN];
  const ys = [-CULL_MARGIN, H + CULL_MARGIN];
  for (const planeZ of [-terrainAmp, terrainAmp]) {
    for (const sx of xs) {
      for (const sy of ys) {
        const g = screenToGround(sx, sy, params, W, H, planeZ);
        if (!g.valid) return [0, steps - 1, 0, steps - 1];
        minX = Math.min(minX, g.wx);
        maxX = Math.max(maxX, g.wx);
        minY = Math.min(minY, g.wy);
        maxY = Math.max(maxY, g.wy);
      }
    }
  }
  return [
    clamp(Math.floor(minX / spacing) - 1, 0, steps - 1),
    clamp(Math.ceil(maxX / spacing) + 1, 0, steps - 1),
    clamp(Math.floor(minY / spacing) - 1, 0, steps - 1),
    clamp(Math.ceil(maxY / spacing) + 1, 0, steps - 1),
  ];
}

export function stepField(
  W: number,
  H: number,
  scene: SceneState,
  mouse: MouseState,
  fs: FieldState,
): FieldFrame {
  const { G } = scene;
  const now = performance.now();
  const dt = Math.min(0.05, (now - fs.lastFrameTime) / 1000);
  fs.lastFrameTime = now;

  const spacing = 22 / G.density;
  const params = projectionParams(G, H);
  const stalkHeight = 35 * G.height;
  const maxBend = (G.bend * Math.PI) / 180;
  const steps = Math.ceil(FIELD_SIZE / spacing) + 1;

  ensureCaches(fs, steps, spacing, G.strandColor, G.hueShift);
  const waves = waveSet(scene, fs.t);

  let background: Uint8ClampedArray | null = null;
  if (G.bgHueShift && G.hueShift > 0) {
    fillBackground(fs, waves, G.bgColor, G.hueShift);
    background = fs.bgPixels;
  }

  let mwx = 0;
  let mwy = 0;
  let mwvalid = false;
  if (mouse.active) {
    const m = screenToGround(mouse.sx, mouse.sy, params, W, H);
    mwx = m.wx;
    mwy = m.wy;
    mwvalid = m.valid;
  }

  const disp = fs.displacement;
  const decay = G.mling > 0.001 ? Math.exp((-dt * Math.LN2) / G.mling) : 0;
  if (decay === 0) {
    disp.fill(0);
  } else if (decay < 0.9999) {
    for (let k = 0; k < disp.length; k++) disp[k] *= decay;
  }

  const [i0, i1, j0, j1] = visibleCells(params, W, H, G.tamp, spacing, steps);
  const capacity = (i1 - i0 + 1) * (j1 - j0 + 1) * STEM_STRIDE;
  if (fs.stems.length < capacity) fs.stems = new Float32Array(capacity);
  const out = fs.stems;
  let count = 0;

  const tkx = (2 * Math.PI) / (300 * G.twx);
  const tky = (2 * Math.PI) / (300 * G.twy);
  const tHalf = G.tamp * 0.5;
  const terrainXs = new Float32Array(i1 - i0 + 1);
  for (let i = i0; i <= i1; i++) terrainXs[i - i0] = Math.sin(i * spacing * tkx);

  const outer = G.mouter;
  const inner = G.minner;
  const outer2 = outer * outer;
  const outerMinusInner = outer - inner;
  const softR = Math.max(8, inner);
  const sign = G.mattract ? -1 : 1;
  const pushScale = G.mforce * dt * 6;
  const focalInv = 600 / params.focal;
  const strength = G.strength;
  const strandWidth = G.strandWidth;
  const colors = fs.colors;
  const noise = fs.noise;
  const scatter = fs.scatter;
  const scatterReach = G.scatter * spacing;

  for (let j = j1; j >= j0; j--) {
    const rowY = j * spacing;
    const terrainYj = Math.sin(rowY * tky);
    for (let i = i0; i <= i1; i++) {
      const cell = j * steps + i;
      let X = i * spacing;
      let Y = rowY;
      let terrain = terrainXs[i - i0] + terrainYj;
      if (scatterReach > 0) {
        X += scatter[cell * 2] * scatterReach;
        Y += scatter[cell * 2 + 1] * scatterReach;
        terrain = Math.sin(X * tkx) + Math.sin(Y * tky);
      }

      sampleWaves(waves, X, Y, noise[cell * 2], noise[cell * 2 + 1]);
      let vx = waveOut[0];
      let vy = waveOut[1];

      const dispIdx = cell * 2;
      if (mwvalid) {
        const ddx = X - mwx;
        const ddy = Y - mwy;
        const dist2 = ddx * ddx + ddy * ddy;
        if (dist2 < outer2) {
          const dist = Math.sqrt(dist2) + 1e-3;
          let falloff: number;
          if (dist <= inner) {
            falloff = 1;
          } else {
            const u = (dist - inner) / outerMinusInner;
            falloff = 1 - u * u * (3 - 2 * u);
          }
          const ds = dist < softR ? dist / softR : 1;
          const dirScale = ds * ds * ds * (ds * (ds * 6 - 15) + 10);
          const push = falloff * dirScale * pushScale;
          const invDist = 1 / dist;
          disp[dispIdx] += sign * ddx * invDist * push;
          disp[dispIdx + 1] += sign * ddy * invDist * push;
        }
      }

      vx += disp[dispIdx];
      vy += disp[dispIdx + 1];

      const mag = Math.sqrt(vx * vx + vy * vy);
      const bendAngle = mag * strength * maxBend;
      const clampedBend = bendAngle < maxBend ? bendAngle : maxBend;
      const invMag = mag > 1e-6 ? 1 / mag : 0;
      const ux = vx * invMag;
      const uy = vy * invMag;

      const sinB = Math.sin(clampedBend);
      const cosB = Math.cos(clampedBend);
      const rootZ = tHalf * terrain;
      const stalk = sinB * stalkHeight;
      const tipX = X + ux * stalk;
      const tipY = Y + uy * stalk;
      const tipZ = rootZ + cosB * stalkHeight;

      const p0 = project3D(X, Y, rootZ, params, W, H);
      if (!p0.valid) continue;
      if (p0.sy < -CULL_MARGIN || p0.sy > H + CULL_MARGIN) continue;
      if (p0.sx < -CULL_MARGIN || p0.sx > W + CULL_MARGIN) continue;
      const p1 = project3D(tipX, tipY, tipZ, params, W, H);
      if (!p1.valid) continue;

      const fade = p0.scale * focalInv < 1 ? p0.scale * focalInv : 1;
      const o = count * STEM_STRIDE;
      out[o + STEM.root] = X;
      out[o + STEM.root + 1] = Y;
      out[o + STEM.root + 2] = rootZ;
      out[o + STEM.tip] = tipX;
      out[o + STEM.tip + 1] = tipY;
      out[o + STEM.tip + 2] = tipZ;
      out[o + STEM.screenRoot] = p0.sx;
      out[o + STEM.screenRoot + 1] = p0.sy;
      out[o + STEM.screenTip] = p1.sx;
      out[o + STEM.screenTip + 1] = p1.sy;
      out[o + STEM.fade] = fade;
      out[o + STEM.alpha] = (0.7 + sinB * 0.4) * fade;
      out[o + STEM.width] = fade * strandWidth > 0.4 ? fade * strandWidth : 0.4;
      out[o + STEM.color] = colors[cell * 3];
      out[o + STEM.color + 1] = colors[cell * 3 + 1];
      out[o + STEM.color + 2] = colors[cell * 3 + 2];
      out[o + STEM.bend] = ux;
      out[o + STEM.bend + 1] = uy;
      out[o + STEM.bendAngle] = clampedBend;
      out[o + STEM.cell] = cell;
      count++;
    }
  }

  fs.t += 0.016;
  return { params, stems: out, stemCount: count, background };
}

// The flower's face at a stem tip: tipped over with the stem by flowerTilt of
// its bend, and twisted by the stem's fixed twist. Its two in-face axes are
// the world x and y axes carried by the smallest rotation that tips vertical
// by that angle toward the bend, so a flower straightening up returns to the
// same orientation whichever way it was pushed. Writes the in-face axes and
// the face normal, each flowerSize long, to faceOut as nine numbers.
export const faceOut = new Float32Array(9);
export function flowerFace(
  stems: Float32Array,
  o: number,
  fs: FieldState,
  flowerTilt: number,
  flowerSize: number,
): void {
  const ux = stems[o + STEM.bend];
  const uy = stems[o + STEM.bend + 1];
  const cell = stems[o + STEM.cell];
  const faceBend = stems[o + STEM.bendAngle] * flowerTilt;
  const faceSin = Math.sin(faceBend);
  const faceCos = Math.cos(faceBend);
  const oneMinusCos = 1 - faceCos;
  const e1x = faceCos + uy * uy * oneMinusCos;
  const exy = -ux * uy * oneMinusCos;
  const e1z = -ux * faceSin;
  const e2y = faceCos + ux * ux * oneMinusCos;
  const e2z = -uy * faceSin;
  const tc = fs.flowerTwist[cell * 2] * flowerSize;
  const ts = fs.flowerTwist[cell * 2 + 1] * flowerSize;
  faceOut[0] = e1x * tc + exy * ts;
  faceOut[1] = exy * tc + e2y * ts;
  faceOut[2] = e1z * tc + e2z * ts;
  faceOut[3] = -e1x * ts + exy * tc;
  faceOut[4] = -exy * ts + e2y * tc;
  faceOut[5] = -e1z * ts + e2z * tc;
  faceOut[6] = ux * faceSin * flowerSize;
  faceOut[7] = uy * faceSin * flowerSize;
  faceOut[8] = faceCos * flowerSize;
}

export function blooms(
  stems: Float32Array,
  o: number,
  fs: FieldState,
  flowerShare: number,
): boolean {
  return fs.flowerBloom[stems[o + STEM.cell]] < flowerShare;
}
