import { FIELD_SIZE } from "../defaults";
import { viewProjection } from "./projection";
import { FLOWER_VERTEX_FLOATS, buildFlowerMesh } from "./flowerMesh";
import {
  BG_GRID,
  STEM,
  STEM_STRIDE,
  blooms,
  faceOut,
  flowerFace,
  parseCssColor,
  type FieldRenderer,
} from "./field";

// The WebGL renderer: the same field as the Canvas 2D one, with each flower a
// lit low-poly mesh in a depth buffer, so a stem in front of a flower hides
// it and one behind is hidden. Every flower is one instance of one mesh, and
// every stem one instance of a quad, so a frame is three draw calls.

// Per stem instance: root xyz, tip xyz, rgb, alpha, width in device px.
const STEM_FLOATS = 11;
// Per flower instance: tip xyz, the face's two in-face axes and normal (each
// xyz, flowerSize long), rgb, distance fade.
const FLOWER_FLOATS = 16;

const NEAR = 10;
const FAR = FIELD_SIZE * 4;

// Light from the upper left of the screen and toward the camera, in the
// camera's right / up / back axes; ambient keeps faces turned away readable.
const LIGHT = [-0.55, 0.5, 0.65];
const AMBIENT = 0.6;
const DIFFUSE = 0.55;

const BG_VS = `#version 300 es
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const BG_FS = `#version 300 es
precision mediump float;
uniform sampler2D uBg;
uniform vec2 uRes;
out vec4 outColor;
void main() {
  vec2 uv = vec2(gl_FragCoord.x / uRes.x, 1.0 - gl_FragCoord.y / uRes.y);
  outColor = vec4(texture(uBg, uv).rgb, 1.0);
}`;

const FLOWER_VS = `#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aTip;
layout(location = 2) in vec3 aAxisX;
layout(location = 3) in vec3 aAxisY;
layout(location = 4) in vec3 aAxisZ;
layout(location = 5) in vec4 aColor;
uniform mat4 uViewProj;
out vec3 vWorld;
flat out vec4 vColor;
void main() {
  vec3 w = aTip + aAxisX * aPos.x + aAxisY * aPos.y + aAxisZ * aPos.z;
  vWorld = w;
  vColor = aColor;
  gl_Position = uViewProj * vec4(w, 1.0);
}`;

// Flat shading from the triangle's own plane (screen-space derivatives), so
// the facets read; the normal is turned toward the camera so a petal's
// underside is lit like its top. Distance fade mixes toward the background
// under the flower, which is what the 2D path's alpha does.
const FLOWER_FS = `#version 300 es
precision highp float;
in vec3 vWorld;
flat in vec4 vColor;
uniform vec3 uCamera;
uniform vec3 uLight;
uniform float uBrightness;
uniform sampler2D uBg;
uniform vec2 uRes;
out vec4 outColor;
void main() {
  vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  if (dot(n, uCamera - vWorld) < 0.0) n = -n;
  float shade = uBrightness * (${AMBIENT.toFixed(3)} + ${DIFFUSE.toFixed(3)} * max(dot(n, uLight), 0.0));
  vec3 bg = texture(uBg, vec2(gl_FragCoord.x / uRes.x, 1.0 - gl_FragCoord.y / uRes.y)).rgb;
  outColor = vec4(mix(bg, min(vColor.rgb * shade, 1.0), vColor.a), 1.0);
}`;

// A stem is a screen-space quad around its projected segment, padded for
// the round caps and a pixel of antialiasing; the fragment shader measures
// the distance to the segment. Lines under a pixel wide are drawn a pixel
// wide at proportionally lower alpha, as Canvas 2D does.
const STEM_VS = `#version 300 es
layout(location = 0) in vec2 aCorner;
layout(location = 1) in vec3 aRoot;
layout(location = 2) in vec3 aTip;
layout(location = 3) in vec4 aColor;
layout(location = 4) in float aWidth;
uniform mat4 uViewProj;
uniform vec2 uRes;
flat out vec2 vA;
flat out vec2 vB;
flat out float vHalf;
flat out vec4 vColor;
void main() {
  vec4 c0 = uViewProj * vec4(aRoot, 1.0);
  vec4 c1 = uViewProj * vec4(aTip, 1.0);
  vec2 s0 = (c0.xy / c0.w * 0.5 + 0.5) * uRes;
  vec2 s1 = (c1.xy / c1.w * 0.5 + 0.5) * uRes;
  float hw = max(aWidth * 0.5, 0.5);
  vec2 d = s1 - s0;
  float len = length(d);
  vec2 dir = len > 1e-3 ? d / len : vec2(1.0, 0.0);
  vec2 side = vec2(-dir.y, dir.x);
  float pad = hw + 1.0;
  bool atTip = aCorner.x > 0.5;
  vec2 p = (atTip ? s1 + dir * pad : s0 - dir * pad) + side * aCorner.y * pad;
  vec4 c = atTip ? c1 : c0;
  gl_Position = vec4(p / uRes * 2.0 - 1.0, c.z / c.w, 1.0);
  vA = s0;
  vB = s1;
  vHalf = hw;
  vColor = vec4(aColor.rgb, aColor.a * min(aWidth, 1.0));
}`;

const STEM_FS = `#version 300 es
precision highp float;
flat in vec2 vA;
flat in vec2 vB;
flat in float vHalf;
flat in vec4 vColor;
out vec4 outColor;
void main() {
  vec2 pa = gl_FragCoord.xy - vA;
  vec2 ba = vB - vA;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  float a = vColor.a * clamp(vHalf + 0.5 - length(pa - ba * h), 0.0, 1.0);
  if (a <= 0.0) discard;
  outColor = vec4(vColor.rgb * a, a);
}`;

function compileProgram(
  gl: WebGL2RenderingContext,
  vsSource: string,
  fsSource: string,
): WebGLProgram | null {
  const program = gl.createProgram();
  const shaders = [
    [gl.VERTEX_SHADER, vsSource],
    [gl.FRAGMENT_SHADER, fsSource],
  ] as const;
  for (const [type, source] of shaders) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.warn("VectorField shader:", gl.getShaderInfoLog(shader));
      return null;
    }
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn("VectorField program:", gl.getProgramInfoLog(program));
    return null;
  }
  return program;
}

// Points instanced attributes at consecutive float fields of one buffer.
function instanceAttributes(
  gl: WebGL2RenderingContext,
  firstLocation: number,
  sizes: number[],
): void {
  const stride = sizes.reduce((a, b) => a + b, 0) * 4;
  let offset = 0;
  sizes.forEach((size, n) => {
    const location = firstLocation + n;
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride, offset);
    gl.vertexAttribDivisor(location, 1);
    offset += size * 4;
  });
}

// onLost runs once if the browser takes the context away; the caller swaps
// in the Canvas 2D renderer, since this canvas can never get a 2D context.
export function createWebGLRenderer(
  canvas: HTMLCanvasElement,
  onLost: () => void,
): FieldRenderer | null {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: true,
    depth: true,
    powerPreference: "low-power",
  });
  if (!gl) return null;

  const bgProgram = compileProgram(gl, BG_VS, BG_FS);
  const flowerProgram = compileProgram(gl, FLOWER_VS, FLOWER_FS);
  const stemProgram = compileProgram(gl, STEM_VS, STEM_FS);
  if (!bgProgram || !flowerProgram || !stemProgram) return null;

  const uniform = (program: WebGLProgram, name: string) =>
    gl.getUniformLocation(program, name);
  const bgU = { bg: uniform(bgProgram, "uBg"), res: uniform(bgProgram, "uRes") };
  const flowerU = {
    viewProj: uniform(flowerProgram, "uViewProj"),
    camera: uniform(flowerProgram, "uCamera"),
    light: uniform(flowerProgram, "uLight"),
    brightness: uniform(flowerProgram, "uBrightness"),
    bg: uniform(flowerProgram, "uBg"),
    res: uniform(flowerProgram, "uRes"),
  };
  const stemU = {
    viewProj: uniform(stemProgram, "uViewProj"),
    res: uniform(stemProgram, "uRes"),
  };

  const bgVao = gl.createVertexArray();

  const mesh = buildFlowerMesh();
  const meshVertices = mesh.length / FLOWER_VERTEX_FLOATS;
  const flowerVao = gl.createVertexArray();
  const meshBuffer = gl.createBuffer();
  const flowerBuffer = gl.createBuffer();
  gl.bindVertexArray(flowerVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, meshBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, FLOWER_VERTEX_FLOATS, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, flowerBuffer);
  instanceAttributes(gl, 1, [3, 3, 3, 3, 4]);

  const stemVao = gl.createVertexArray();
  const cornerBuffer = gl.createBuffer();
  const stemBuffer = gl.createBuffer();
  gl.bindVertexArray(stemVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, cornerBuffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([0, -1, 0, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW,
  );
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, stemBuffer);
  instanceAttributes(gl, 1, [3, 3, 4, 1]);
  gl.bindVertexArray(null);

  const bgTexture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, bgTexture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  let flatBg = "";
  let petalColor = "";
  let petalRgb = [1, 1, 1];

  let W = 1;
  let H = 1;
  let dpr = 1;
  let stemData = new Float32Array(0);
  let flowerData = new Float32Array(0);

  const handleLost = () => onLost();
  canvas.addEventListener("webglcontextlost", handleLost);

  return {
    resize(w, h, d) {
      W = w;
      H = h;
      dpr = d;
      canvas.width = w * d;
      canvas.height = h * d;
    },

    draw({ G }, frame, fs) {
      if (gl.isContextLost()) return;
      const { stems, stemCount, params } = frame;
      const resX = canvas.width;
      const resY = canvas.height;
      gl.viewport(0, 0, resX, resY);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, bgTexture);
      if (frame.background) {
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          BG_GRID,
          BG_GRID,
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          frame.background,
        );
        flatBg = "";
      } else if (flatBg !== G.bgColor) {
        const [r, g, b] = parseCssColor(G.bgColor);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          1,
          1,
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          new Uint8Array([r, g, b, 255]),
        );
        flatBg = G.bgColor;
      }

      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.useProgram(bgProgram);
      gl.uniform1i(bgU.bg, 0);
      gl.uniform2f(bgU.res, resX, resY);
      gl.bindVertexArray(bgVao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.depthMask(true);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      const viewProj = viewProjection(params, W, H, NEAR, FAR);

      if (G.showFlowers) {
        if (flowerData.length < stemCount * FLOWER_FLOATS) {
          flowerData = new Float32Array(stemCount * FLOWER_FLOATS);
        }
        if (petalColor !== G.flowerColor) {
          petalRgb = parseCssColor(G.flowerColor).map((c) => c / 255);
          petalColor = G.flowerColor;
        }
        let flowers = 0;
        for (let n = 0; n < stemCount; n++) {
          const o = n * STEM_STRIDE;
          if (!blooms(stems, o, fs, G.flowerShare)) continue;
          // A solid flower holds up seen from the side, so it sits square to
          // its stem; flowerTilt is for the flat 2D one.
          flowerFace(stems, o, fs, 1, G.flowerSize);
          const f = flowers * FLOWER_FLOATS;
          flowerData[f] = stems[o + STEM.tip];
          flowerData[f + 1] = stems[o + STEM.tip + 1];
          flowerData[f + 2] = stems[o + STEM.tip + 2];
          flowerData.set(faceOut, f + 3);
          flowerData.set(petalRgb, f + 12);
          flowerData[f + 15] = stems[o + STEM.fade];
          flowers++;
        }
        if (flowers > 0) {
          const { r, u, f, camPos } = params;
          const lx = r.x * LIGHT[0] + u.x * LIGHT[1] - f.x * LIGHT[2];
          const ly = r.y * LIGHT[0] + u.y * LIGHT[1] - f.y * LIGHT[2];
          const lz = r.z * LIGHT[0] + u.z * LIGHT[1] - f.z * LIGHT[2];
          const ll = Math.hypot(lx, ly, lz);
          gl.enable(gl.DEPTH_TEST);
          gl.depthFunc(gl.LEQUAL);
          gl.useProgram(flowerProgram);
          gl.uniformMatrix4fv(flowerU.viewProj, false, viewProj);
          gl.uniform3f(flowerU.camera, camPos.x, camPos.y, camPos.z);
          gl.uniform3f(flowerU.light, lx / ll, ly / ll, lz / ll);
          gl.uniform1f(flowerU.brightness, G.flowerBrightness);
          gl.uniform1i(flowerU.bg, 0);
          gl.uniform2f(flowerU.res, resX, resY);
          gl.bindVertexArray(flowerVao);
          gl.bindBuffer(gl.ARRAY_BUFFER, flowerBuffer);
          gl.bufferData(
            gl.ARRAY_BUFFER,
            flowerData.subarray(0, flowers * FLOWER_FLOATS),
            gl.DYNAMIC_DRAW,
          );
          gl.drawArraysInstanced(gl.TRIANGLES, 0, meshVertices, flowers);
        }
      }

      if (G.showStrands && stemCount > 0) {
        if (stemData.length < stemCount * STEM_FLOATS) {
          stemData = new Float32Array(stemCount * STEM_FLOATS);
        }
        for (let n = 0; n < stemCount; n++) {
          const o = n * STEM_STRIDE;
          const s = n * STEM_FLOATS;
          stemData.set(stems.subarray(o + STEM.root, o + STEM.root + 6), s);
          stemData[s + 6] = stems[o + STEM.color] / 255;
          stemData[s + 7] = stems[o + STEM.color + 1] / 255;
          stemData[s + 8] = stems[o + STEM.color + 2] / 255;
          stemData[s + 9] = Math.min(stems[o + STEM.alpha], 1);
          stemData[s + 10] = stems[o + STEM.width] * dpr;
        }
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LEQUAL);
        gl.depthMask(false);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(stemProgram);
        gl.uniformMatrix4fv(stemU.viewProj, false, viewProj);
        gl.uniform2f(stemU.res, resX, resY);
        gl.bindVertexArray(stemVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, stemBuffer);
        gl.bufferData(
          gl.ARRAY_BUFFER,
          stemData.subarray(0, stemCount * STEM_FLOATS),
          gl.DYNAMIC_DRAW,
        );
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, stemCount);
      }
      gl.bindVertexArray(null);
    },

    dispose() {
      canvas.removeEventListener("webglcontextlost", handleLost);
      // Free the context now rather than at garbage collection; browsers cap
      // how many can be live, and each page with a field makes a new one.
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
