import { vars } from "@/lib/theme/tokens.css";
import {
  TAU,
  type MindmapKind,
  type MindmapLaidNode,
  type MindmapLayout,
  type MindmapTreeNode,
} from "../../_lib/mindmapModel";

export type Colors = {
  tileFill: string;
  paper: string;
  ink: string;
  inkSoft: string;
  muted: string;
  fontFamily: string;
};

export type DrawNode = {
  id: string;
  kind: MindmapKind;
  completed: boolean;
  href: string | null;
  x: number;
  y: number;
  w: number;
  h: number;
  cy: number;
  fill: string;
  border: string;
  dotR: number;
  dotX: number;
  dotColor: string;
  borderW: number;
  label: string;
  labelX: number;
  labelFont: string;
  textColor: string;
  countText: string;
  countX: number;
  countColor: string;
  countFont: string;
};

export type DrawEdge = {
  x1: number;
  y1: number;
  c1x: number;
  c1y: number;
  c2x: number;
  c2y: number;
  x2: number;
  y2: number;
  fromId: string;
  toId: string;
  stroke: string;
  width: number;
};

export type DrawList = { nodes: DrawNode[]; edges: DrawEdge[] };

export type CanvasPoint = { x: number; y: number };

// The viewport transform: screen = world * scale + pan.
export type CanvasView = { scale: number; pan: CanvasPoint };

// Hovering a branch (connector) focuses it like hovering the node it feeds,
// within this screen-space tolerance. Sampled coarsely — plenty for hover.
const HOVER_EDGE_TOL_PX = 7;
const EDGE_SAMPLES = 14;

// Per-kind draw spec: pill padding, dot radius, font, and which resolved
// color the label uses.
const KIND: Record<
  MindmapKind,
  { padL: number; dotR: number; font: string; text: keyof Colors }
> = {
  root: { padL: 18, dotR: 0, font: "650 40px", text: "ink" },
  role: { padL: 11, dotR: 4.5, font: "650 13px", text: "ink" },
  category: { padL: 11, dotR: 3.5, font: "550 12px", text: "ink" },
  item: { padL: 11, dotR: 4, font: "500 11.5px", text: "ink" },
  leaf: { padL: 9, dotR: 3, font: "450 11px", text: "inkSoft" },
};

// Branch stroke weight tapers by the depth of the edge's child: a thick trunk
// out to each role, thinning down to a hairline twig at the leaves.
const EDGE_WIDTH: Record<MindmapKind, number> = {
  root: 3.4,
  role: 3.4,
  category: 2.2,
  item: 1.7,
  leaf: 1.1,
};

export function screenToWorld(
  point: CanvasPoint,
  view: CanvasView,
): CanvasPoint {
  return {
    x: (point.x - view.pan.x) / view.scale,
    y: (point.y - view.pan.y) / view.scale,
  };
}

export function worldToScreen(
  point: CanvasPoint,
  view: CanvasView,
): CanvasPoint {
  return {
    x: point.x * view.scale + view.pan.x,
    y: point.y * view.scale + view.pan.y,
  };
}

// The pan that puts a world point at the middle of the viewport.
export function panToCenter(
  size: { w: number; h: number },
  world: CanvasPoint,
  scale: number,
): CanvasPoint {
  return {
    x: size.w / 2 - world.x * scale,
    y: size.h / 2 - world.y * scale,
  };
}

// The pan that keeps the world point under the screen pivot fixed while the
// scale changes from prevScale to nextScale.
export function panForScaleChange(
  pivot: CanvasPoint,
  pan: CanvasPoint,
  prevScale: number,
  nextScale: number,
): CanvasPoint {
  const world = screenToWorld(pivot, { scale: prevScale, pan });
  return {
    x: pivot.x - world.x * nextScale,
    y: pivot.y - world.y * nextScale,
  };
}

// Squared distance from (px,py) to segment a->b — squared to skip the sqrt in
// the hit-test hot loop.
export function pointSegDist2(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  const ex = px - cx;
  const ey = py - cy;
  return ex * ex + ey * ey;
}

// Resolve the themed CSS custom properties to concrete color strings the
// canvas can use — read back through a probe so the current theme applies.
export function resolveColors(host: HTMLElement): Colors {
  const probe = document.createElement("span");
  probe.style.position = "absolute";
  probe.style.visibility = "hidden";
  probe.style.pointerEvents = "none";
  host.appendChild(probe);
  const read = (token: string) => {
    probe.style.color = token;
    return getComputedStyle(probe).color;
  };
  const colors: Colors = {
    tileFill: read(vars.tileFill),
    paper: read(vars.paper),
    ink: read(vars.ink),
    inkSoft: read(vars.inkSoft),
    muted: read(vars.muted),
    fontFamily: "",
  };
  probe.style.fontFamily = vars.font.ui;
  colors.fontFamily = getComputedStyle(probe).fontFamily || "sans-serif";
  host.removeChild(probe);
  return colors;
}

export function ellipsize(
  ctx: { measureText: (text: string) => { width: number } },
  text: string,
  maxWidth: number,
): string {
  if (maxWidth <= 0) return "";
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (
    trimmed.length > 0 &&
    ctx.measureText(`${trimmed}…`).width > maxWidth
  ) {
    trimmed = trimmed.slice(0, -1);
  }
  return trimmed.length ? `${trimmed}…` : "…";
}

// Bake per-node draw data once (positions, ellipsized labels, resolved
// colors) so the hot draw loop only fills paths and text.
export function buildDrawList(
  layout: MindmapLayout,
  colors: Colors,
  mctx: CanvasRenderingContext2D,
): DrawList {
  const kindById = new Map<string, MindmapKind>();
  for (const laid of layout.nodes) kindById.set(laid.node.id, laid.node.kind);

  const nodes = layout.nodes.map((laid: MindmapLaidNode): DrawNode => {
    const n = laid.node;
    const spec = KIND[n.kind];
    const x = laid.x - laid.w / 2;
    const y = laid.y - laid.h / 2;
    let labelX = x + spec.padL;
    let dotX = 0;
    if (spec.dotR > 0) {
      dotX = labelX + spec.dotR;
      labelX += spec.dotR * 2 + 6;
    }
    let rightX = x + laid.w - spec.padL;
    let countText = "";
    const countX = rightX;
    if ((n.kind === "role" || n.kind === "category") && n.itemCount > 0) {
      countText = String(n.itemCount);
      mctx.font = `400 10px ${colors.fontFamily}`;
      rightX -= mctx.measureText(countText).width + 6;
    }
    const labelFont = `${spec.font} ${colors.fontFamily}`;
    mctx.font = labelFont;
    const isRoot = n.kind === "root";
    return {
      id: n.id,
      kind: n.kind,
      completed: n.completed,
      href: n.href,
      x,
      y,
      w: laid.w,
      h: laid.h,
      cy: laid.y,
      // The root reads as a paper coin; every other card sits on the tile fill.
      fill: isRoot ? colors.paper : colors.tileFill,
      // Ink borders (the readable text ink) outline every card so they stay
      // legible against the canvas; the root's ring is a touch heavier.
      border: colors.ink,
      borderW: isRoot ? 1 : n.kind === "role" ? 1.8 : 1,
      dotR: spec.dotR,
      dotX,
      dotColor: n.color ?? colors.muted,
      label: ellipsize(mctx, n.label, rightX - labelX),
      labelX,
      labelFont,
      textColor: colors[spec.text],
      countText,
      countX,
      countColor: colors.muted,
      countFont: `400 10px ${colors.fontFamily}`,
    };
  });

  const edges = layout.edges.map(
    (e): DrawEdge => ({
      x1: e.x1,
      y1: e.y1,
      c1x: e.c1x,
      c1y: e.c1y,
      c2x: e.c2x,
      c2y: e.c2y,
      x2: e.x2,
      y2: e.y2,
      fromId: e.fromId,
      toId: e.toId,
      stroke: e.color ?? colors.muted,
      width: EDGE_WIDTH[kindById.get(e.toId) ?? "item"],
    }),
  );

  return { nodes, edges };
}

function pillPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const r = Math.min(h / 2, w / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Paints one frame: branches first, then the node pills, dimming whatever is
// outside the focus set.
export function paintMindmap(
  ctx: CanvasRenderingContext2D,
  list: DrawList,
  frame: {
    w: number;
    h: number;
    dpr: number;
    view: CanvasView;
    focus: Set<string> | null;
  },
): void {
  const { w, h, dpr, focus } = frame;
  const { scale: s, pan } = frame.view;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.translate(pan.x, pan.y);
  ctx.scale(s, s);

  for (const e of list.edges) {
    const active = !focus || (focus.has(e.fromId) && focus.has(e.toId));
    ctx.globalAlpha = active ? 0.72 : 0.1;
    ctx.lineWidth = e.width / s;
    ctx.strokeStyle = e.stroke;
    ctx.beginPath();
    ctx.moveTo(e.x1, e.y1);
    ctx.bezierCurveTo(e.c1x, e.c1y, e.c2x, e.c2y, e.x2, e.y2);
    ctx.stroke();
  }

  ctx.textBaseline = "middle";
  for (const nd of list.nodes) {
    const dim = focus ? !focus.has(nd.id) : false;
    ctx.globalAlpha = dim
      ? nd.completed
        ? 0.16
        : 0.28
      : nd.completed
        ? 0.5
        : 1;

    pillPath(ctx, nd.x, nd.y, nd.w, nd.h);
    ctx.fillStyle = nd.fill;
    ctx.fill();
    ctx.lineWidth = nd.borderW / s;
    ctx.strokeStyle = nd.border;
    ctx.stroke();

    if (nd.dotR > 0) {
      ctx.beginPath();
      ctx.fillStyle = nd.dotColor;
      ctx.arc(nd.dotX, nd.cy, nd.dotR, 0, TAU);
      ctx.fill();
    }

    if (nd.countText) {
      ctx.font = nd.countFont;
      ctx.fillStyle = nd.countColor;
      ctx.textAlign = "right";
      ctx.fillText(nd.countText, nd.countX, nd.cy);
    }

    ctx.font = nd.labelFont;
    ctx.fillStyle = nd.textColor;
    if (nd.kind === "root") {
      // Hubot Sans bearings make pure advance-centring read right and pure
      // ink-centring read left; a left-heavy label like "Me" balances between
      // them, biased toward the advance centre (and use the real ink bounds
      // vertically).
      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      const m = ctx.measureText(nd.label);
      const centerX = nd.x + nd.w / 2;
      const advancePen = centerX - m.width / 2;
      const inkPen =
        centerX - (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2;
      const inkY =
        nd.cy + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
      ctx.fillText(nd.label, advancePen * 0.65 + inkPen * 0.35, inkY);
      ctx.textBaseline = "middle";
    } else {
      ctx.textAlign = "left";
      ctx.fillText(nd.label, nd.labelX, nd.cy);
    }
  }
  ctx.globalAlpha = 1;
}

// The topmost node under a screen point (later nodes paint over earlier ones).
export function hitTestNode(
  list: DrawList,
  screen: CanvasPoint,
  view: CanvasView,
): DrawNode | null {
  const { x: wx, y: wy } = screenToWorld(screen, view);
  let hit: DrawNode | null = null;
  for (const nd of list.nodes) {
    if (
      wx >= nd.x &&
      wx <= nd.x + nd.w &&
      wy >= nd.y &&
      wy <= nd.y + nd.h
    ) {
      hit = nd;
    }
  }
  return hit;
}

// Nearest branch under the cursor (its child-node id), or null. Each edge's
// bezier is sampled into a short polyline and distance-tested; the control
// hull gives a cheap bounding-box reject first.
export function hitTestEdge(
  list: DrawList,
  screen: CanvasPoint,
  view: CanvasView,
): string | null {
  const { x: wx, y: wy } = screenToWorld(screen, view);
  const tol = HOVER_EDGE_TOL_PX / view.scale;
  let bestDist2 = tol * tol;
  let bestId: string | null = null;
  for (const e of list.edges) {
    const minX = Math.min(e.x1, e.c1x, e.c2x, e.x2) - tol;
    const maxX = Math.max(e.x1, e.c1x, e.c2x, e.x2) + tol;
    const minY = Math.min(e.y1, e.c1y, e.c2y, e.y2) - tol;
    const maxY = Math.max(e.y1, e.c1y, e.c2y, e.y2) + tol;
    if (wx < minX || wx > maxX || wy < minY || wy > maxY) continue;
    let px = e.x1;
    let py = e.y1;
    for (let i = 1; i <= EDGE_SAMPLES; i++) {
      const t = i / EDGE_SAMPLES;
      const mt = 1 - t;
      const bx =
        mt * mt * mt * e.x1 +
        3 * mt * mt * t * e.c1x +
        3 * mt * t * t * e.c2x +
        t * t * t * e.x2;
      const by =
        mt * mt * mt * e.y1 +
        3 * mt * mt * t * e.c1y +
        3 * mt * t * t * e.c2y +
        t * t * t * e.y2;
      const d2 = pointSegDist2(wx, wy, px, py, bx, by);
      if (d2 < bestDist2) {
        bestDist2 = d2;
        bestId = e.toId;
      }
      px = bx;
      py = by;
    }
  }
  return bestId;
}

// The hovered node, its ancestors up to the root, and its whole subtree.
export function computeFocus(
  id: string,
  parentById: ReadonlyMap<string, string>,
  nodeById: ReadonlyMap<string, { node: MindmapTreeNode }>,
): Set<string> {
  const set = new Set<string>();
  let cursor: string | undefined = id;
  while (cursor && !set.has(cursor)) {
    set.add(cursor);
    cursor = parentById.get(cursor);
  }
  const hovered = nodeById.get(id);
  if (hovered) {
    const stack = [...hovered.node.children];
    while (stack.length) {
      const child = stack.pop();
      if (!child) continue;
      set.add(child.id);
      stack.push(...child.children);
    }
  }
  return set;
}
