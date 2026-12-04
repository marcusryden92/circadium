import {
  computeFocus,
  ellipsize,
  hitTestEdge,
  hitTestNode,
  panForScaleChange,
  panToCenter,
  pointSegDist2,
  screenToWorld,
  worldToScreen,
  type DrawEdge,
  type DrawList,
  type DrawNode,
} from "@/app/(protected)/mindmap/_components/MindmapCanvas/mindmapDraw";

const node = (over: Partial<DrawNode> & { id: string }): DrawNode => ({
  kind: "item",
  completed: false,
  href: null,
  x: 0,
  y: 0,
  w: 100,
  h: 20,
  cy: 10,
  fill: "",
  border: "",
  dotR: 0,
  dotX: 0,
  dotColor: "",
  borderW: 1,
  label: "",
  labelX: 0,
  labelFont: "",
  textColor: "",
  countText: "",
  countX: 0,
  countColor: "",
  countFont: "",
  ...over,
});

const edge = (over: Partial<DrawEdge> & { toId: string }): DrawEdge => ({
  x1: 0,
  y1: 0,
  c1x: 0,
  c1y: 0,
  c2x: 0,
  c2y: 0,
  x2: 0,
  y2: 0,
  fromId: "from",
  stroke: "",
  width: 1,
  ...over,
});

const view = { scale: 2, pan: { x: 10, y: -20 } };

describe("screen and world conversion", () => {
  it("round-trips a point", () => {
    const world = { x: 37.5, y: -12 };
    expect(screenToWorld(worldToScreen(world, view), view)).toEqual(world);
  });

  it("applies scale then pan going to the screen", () => {
    expect(worldToScreen({ x: 5, y: 5 }, view)).toEqual({ x: 20, y: -10 });
  });

  it("centers a world point in the viewport", () => {
    const pan = panToCenter({ w: 400, h: 200 }, { x: 50, y: 30 }, 2);
    expect(worldToScreen({ x: 50, y: 30 }, { scale: 2, pan })).toEqual({
      x: 200,
      y: 100,
    });
  });

  it("keeps the pivot's world point fixed across a scale change", () => {
    const pivot = { x: 120, y: 80 };
    const pan = { x: 30, y: 10 };
    const before = screenToWorld(pivot, { scale: 1, pan });
    const nextPan = panForScaleChange(pivot, pan, 1, 3);
    const after = screenToWorld(pivot, { scale: 3, pan: nextPan });
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });
});

describe("pointSegDist2", () => {
  it("measures squared distance to the interior of a segment", () => {
    expect(pointSegDist2(5, 3, 0, 0, 10, 0)).toBe(9);
  });

  it("clamps to the endpoints", () => {
    expect(pointSegDist2(-3, 4, 0, 0, 10, 0)).toBe(25);
    expect(pointSegDist2(13, 4, 0, 0, 10, 0)).toBe(25);
  });

  it("handles a zero-length segment", () => {
    expect(pointSegDist2(3, 4, 0, 0, 0, 0)).toBe(25);
  });
});

describe("ellipsize", () => {
  const ctx = {
    measureText: (text: string) => ({ width: text.length * 10 }),
  };

  it("returns the text when it fits", () => {
    expect(ellipsize(ctx, "abc", 30)).toBe("abc");
  });

  it("trims and appends an ellipsis", () => {
    expect(ellipsize(ctx, "abcdef", 40)).toBe("abc…");
  });

  it("returns an empty string without room", () => {
    expect(ellipsize(ctx, "abc", 0)).toBe("");
  });

  it("falls back to a bare ellipsis", () => {
    expect(ellipsize(ctx, "abcdef", 5)).toBe("…");
  });
});

describe("hitTestNode", () => {
  const list: DrawList = {
    nodes: [
      node({ id: "under", x: 0, y: 0, w: 100, h: 40 }),
      node({ id: "over", x: 50, y: 0, w: 100, h: 40 }),
    ],
    edges: [],
  };
  const identity = { scale: 1, pan: { x: 0, y: 0 } };

  it("returns the topmost node under the point", () => {
    expect(hitTestNode(list, { x: 75, y: 10 }, identity)?.id).toBe("over");
    expect(hitTestNode(list, { x: 25, y: 10 }, identity)?.id).toBe("under");
  });

  it("returns null on empty space", () => {
    expect(hitTestNode(list, { x: 200, y: 10 }, identity)).toBeNull();
  });

  it("maps the screen point through the viewport transform", () => {
    expect(
      hitTestNode(list, { x: 210, y: 10 }, { scale: 2, pan: { x: 10, y: 0 } })
        ?.id,
    ).toBe("over");
  });
});

describe("hitTestEdge", () => {
  const list: DrawList = {
    nodes: [],
    edges: [
      edge({
        toId: "child",
        x1: 0,
        y1: 0,
        c1x: 30,
        c1y: 0,
        c2x: 70,
        c2y: 0,
        x2: 100,
        y2: 0,
      }),
    ],
  };
  const identity = { scale: 1, pan: { x: 0, y: 0 } };

  it("returns the child id of a branch within tolerance", () => {
    expect(hitTestEdge(list, { x: 50, y: 5 }, identity)).toBe("child");
  });

  it("returns null beyond the tolerance", () => {
    expect(hitTestEdge(list, { x: 50, y: 30 }, identity)).toBeNull();
  });

  it("keeps the tolerance in screen pixels when zoomed", () => {
    const zoomed = { scale: 4, pan: { x: 0, y: 0 } };
    expect(hitTestEdge(list, { x: 200, y: 6 }, zoomed)).toBe("child");
    expect(hitTestEdge(list, { x: 200, y: 12 }, zoomed)).toBeNull();
  });
});

describe("computeFocus", () => {
  const leaf = { id: "leaf", children: [] };
  const child = { id: "child", children: [leaf] };
  const sibling = { id: "sibling", children: [] };
  const nodeById = new Map<string, { node: never }>([
    ["child", { node: child as never }],
    ["sibling", { node: sibling as never }],
  ]);
  const parentById = new Map([
    ["child", "role"],
    ["role", "root"],
    ["leaf", "child"],
  ]);

  it("covers the ancestors and the whole subtree", () => {
    expect([...computeFocus("child", parentById, nodeById)].sort()).toEqual([
      "child",
      "leaf",
      "role",
      "root",
    ]);
  });

  it("includes an unknown id on its own", () => {
    expect([...computeFocus("ghost", parentById, nodeById)]).toEqual(["ghost"]);
  });

  it("stops on a parent cycle", () => {
    const cyclic = new Map([
      ["a", "b"],
      ["b", "a"],
    ]);
    expect([...computeFocus("a", cyclic, new Map())].sort()).toEqual([
      "a",
      "b",
    ]);
  });
});
