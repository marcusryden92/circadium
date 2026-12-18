import { MARK_PATH } from "@circadium/shared/brand/mark";
import { project3D } from "./projection";
import {
  BG_GRID,
  STEM,
  STEM_STRIDE,
  blooms,
  faceOut,
  flowerFace,
  type FieldRenderer,
} from "./field";

// The Canvas 2D renderer: phones, and any browser without WebGL. Flowers are
// the flat mark, projected onto the face they would have in 3D.

// Quantization for bucket batching. Color quantized to 5 bits/channel; alpha
// and line-width quantized to coarser buckets. Trade-off is invisible banding
// for thousands of strands collapsing into ~hundreds of draw calls per frame.
const ALPHA_BUCKETS = 16;
const WIDTH_BUCKETS = 8;
const WIDTH_STEP = 0.5;
const ALPHA_MAX = ALPHA_BUCKETS - 1;
const WIDTH_MAX = WIDTH_BUCKETS - 1;

// The flower is rasterized once per size and drawn with drawImage; canvas
// downscaling has no mipmaps, so each draw picks the smallest sprite that
// still covers it instead of shrinking one large one (which shimmers).
const FLOWER_SPRITE_SIZES = [16, 32, 64, 128];
// Below this on-screen radius a flower is a smudge; the stem tip reads better.
const MIN_FLOWER_PX = 1.5;
// Per flower in flowerDraws: the two screen-space axes of the projected face,
// the tip, alpha, on-screen radius.
const FLOWER_STRIDE = 8;

function packKey(
  r: number,
  g: number,
  b: number,
  aBucket: number,
  wBucket: number,
): number {
  const rQ = r >> 3;
  const gQ = g >> 3;
  const bQ = b >> 3;
  return (
    ((rQ * 32 + gQ) * 32 + bQ) * (ALPHA_BUCKETS * WIDTH_BUCKETS) +
    aBucket * WIDTH_BUCKETS +
    wBucket
  );
}

function unpackR(key: number): number {
  const cQ = (key / (ALPHA_BUCKETS * WIDTH_BUCKETS)) | 0;
  return (((cQ >> 10) & 31) << 3) | 4;
}
function unpackG(key: number): number {
  const cQ = (key / (ALPHA_BUCKETS * WIDTH_BUCKETS)) | 0;
  return (((cQ >> 5) & 31) << 3) | 4;
}
function unpackB(key: number): number {
  const cQ = (key / (ALPHA_BUCKETS * WIDTH_BUCKETS)) | 0;
  return ((cQ & 31) << 3) | 4;
}
function unpackAlpha(key: number): number {
  return ((key / WIDTH_BUCKETS) | 0) % ALPHA_BUCKETS;
}
function unpackWidth(key: number): number {
  return key % WIDTH_BUCKETS;
}

function flowerSprites(color: string): HTMLCanvasElement[] {
  const mark = new Path2D(MARK_PATH);
  return FLOWER_SPRITE_SIZES.map((size) => {
    const sprite = document.createElement("canvas");
    sprite.width = size;
    sprite.height = size;
    const g = sprite.getContext("2d");
    if (g) {
      g.scale(size / 100, size / 100);
      g.fillStyle = color;
      g.fill(mark, "evenodd");
    }
    return sprite;
  });
}

export function createCanvas2DRenderer(
  canvas: HTMLCanvasElement,
): FieldRenderer | null {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  let W = 1;
  let H = 1;
  let dpr = 1;
  const lineBuckets = new Map<number, number[]>();
  const flowerDraws: number[] = [];
  let sprites: HTMLCanvasElement[] = [];
  let spriteColor = "";
  const bgCanvas = document.createElement("canvas");
  bgCanvas.width = BG_GRID;
  bgCanvas.height = BG_GRID;
  const bgCtx = bgCanvas.getContext("2d");
  const bgImage = bgCtx?.createImageData(BG_GRID, BG_GRID) ?? null;

  return {
    resize(w, h, d) {
      W = w;
      H = h;
      dpr = d;
      canvas.width = w * d;
      canvas.height = h * d;
      ctx.setTransform(d, 0, 0, d, 0, 0);
    },

    draw({ G }, frame, fs) {
      const { stems, stemCount, params } = frame;

      if (frame.background && bgCtx && bgImage) {
        bgImage.data.set(frame.background);
        bgCtx.putImageData(bgImage, 0, 0);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(bgCanvas, 0, 0, W, H);
      } else {
        ctx.fillStyle = G.bgColor;
        ctx.fillRect(0, 0, W, H);
      }

      for (const arr of lineBuckets.values()) arr.length = 0;
      flowerDraws.length = 0;

      for (let n = 0; n < stemCount; n++) {
        const o = n * STEM_STRIDE;
        const sx0 = stems[o + STEM.screenRoot];
        const sy0 = stems[o + STEM.screenRoot + 1];
        const sx1 = stems[o + STEM.screenTip];
        const sy1 = stems[o + STEM.screenTip + 1];
        const fade = stems[o + STEM.fade];

        if (G.showStrands) {
          let aBucket = (stems[o + STEM.alpha] * ALPHA_BUCKETS) | 0;
          if (aBucket < 0) aBucket = 0;
          else if (aBucket > ALPHA_MAX) aBucket = ALPHA_MAX;
          let wBucket = (stems[o + STEM.width] / WIDTH_STEP) | 0;
          if (wBucket < 0) wBucket = 0;
          else if (wBucket > WIDTH_MAX) wBucket = WIDTH_MAX;
          const key = packKey(
            stems[o + STEM.color],
            stems[o + STEM.color + 1],
            stems[o + STEM.color + 2],
            aBucket,
            wBucket,
          );
          let arr = lineBuckets.get(key);
          if (!arr) {
            arr = [];
            lineBuckets.set(key, arr);
          }
          arr.push(sx0, sy0, sx1, sy1);
        }

        if (G.showFlowers && blooms(stems, o, fs, G.flowerShare)) {
          flowerFace(stems, o, fs, G.flowerTilt, G.flowerSize);
          const tx = stems[o + STEM.tip];
          const ty = stems[o + STEM.tip + 1];
          const tz = stems[o + STEM.tip + 2];
          const q1 = project3D(
            tx + faceOut[0],
            ty + faceOut[1],
            tz + faceOut[2],
            params,
            W,
            H,
          );
          const q2 = project3D(
            tx + faceOut[3],
            ty + faceOut[4],
            tz + faceOut[5],
            params,
            W,
            H,
          );
          if (q1.valid && q2.valid) {
            const ax = q1.sx - sx1;
            const ay = q1.sy - sy1;
            const bx = q2.sx - sx1;
            const by = q2.sy - sy1;
            const radius = Math.sqrt(
              Math.max(ax * ax + ay * ay, bx * bx + by * by),
            );
            if (radius >= MIN_FLOWER_PX) {
              flowerDraws.push(ax, ay, bx, by, sx1, sy1, fade, radius);
            }
          }
        }
      }

      ctx.lineCap = "round";
      if (G.showStrands) {
        for (const [key, arr] of lineBuckets) {
          const len = arr.length;
          if (len === 0) continue;
          const a = (unpackAlpha(key) + 0.5) / ALPHA_BUCKETS;
          const w = (unpackWidth(key) + 0.5) * WIDTH_STEP;
          ctx.strokeStyle = `rgba(${unpackR(key)},${unpackG(key)},${unpackB(key)},${a})`;
          ctx.lineWidth = w;
          ctx.beginPath();
          for (let q = 0; q < len; q += 4) {
            ctx.moveTo(arr[q], arr[q + 1]);
            ctx.lineTo(arr[q + 2], arr[q + 3]);
          }
          ctx.stroke();
        }
      }

      if (flowerDraws.length > 0) {
        if (spriteColor !== G.flowerColor || sprites.length === 0) {
          sprites = flowerSprites(G.flowerColor);
          spriteColor = G.flowerColor;
        }
        const largest = sprites[sprites.length - 1];
        for (let q = 0; q < flowerDraws.length; q += FLOWER_STRIDE) {
          const diameter = 2 * flowerDraws[q + 7] * dpr;
          let sprite = largest;
          for (let s = 0; s < sprites.length; s++) {
            if (sprites[s].width >= diameter) {
              sprite = sprites[s];
              break;
            }
          }
          ctx.globalAlpha = flowerDraws[q + 6];
          // Each flower's face transform is composed onto the
          // device-pixel-ratio scale and the scale restored after.
          ctx.setTransform(
            flowerDraws[q] * dpr,
            flowerDraws[q + 1] * dpr,
            flowerDraws[q + 2] * dpr,
            flowerDraws[q + 3] * dpr,
            flowerDraws[q + 4] * dpr,
            flowerDraws[q + 5] * dpr,
          );
          ctx.drawImage(sprite, -1, -1, 2, 2);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.globalAlpha = 1;
      }
    },

    dispose() {},
  };
}
