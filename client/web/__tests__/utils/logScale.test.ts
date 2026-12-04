import {
  logSliderToValue,
  valueToLogSlider,
  logRange,
} from "@/utils/logScale";
import {
  ZOOM_MIN_PX_PER_DAY,
  ZOOM_MAX_PX_PER_DAY,
} from "@/app/(protected)/graph/_lib/graphModel";
import {
  MINDMAP_ZOOM_MIN_SCALE,
  MINDMAP_ZOOM_MAX_SCALE,
} from "@/app/(protected)/mindmap/_lib/mindmapModel";

describe("graph zoom mapping (px per day, rounded by the caller)", () => {
  const toPxPerDay = (t: number) =>
    Math.round(logSliderToValue(t, ZOOM_MIN_PX_PER_DAY, ZOOM_MAX_PX_PER_DAY));
  const toSlider = (px: number) =>
    valueToLogSlider(px, ZOOM_MIN_PX_PER_DAY, ZOOM_MAX_PX_PER_DAY);

  it("keeps the range bounds", () => {
    expect(ZOOM_MIN_PX_PER_DAY).toBe(6);
    expect(ZOOM_MAX_PX_PER_DAY).toBe(960);
  });

  it("maps slider positions to the pinned px-per-day values", () => {
    expect([0, 25, 50, 75, 100].map(toPxPerDay)).toEqual([6, 21, 76, 270, 960]);
  });

  it("maps px per day back to the pinned slider positions", () => {
    expect(toSlider(30)).toBeCloseTo(31.711976200758937, 10);
    expect(toSlider(100)).toBeCloseTo(55.4347657673359, 10);
  });

  it("clamps out-of-range values onto the slider ends", () => {
    expect(toSlider(1)).toBe(0);
    expect(toSlider(5000)).toBe(100);
  });
});

describe("mindmap zoom mapping (unrounded scale)", () => {
  const toScale = (t: number) =>
    logSliderToValue(t, MINDMAP_ZOOM_MIN_SCALE, MINDMAP_ZOOM_MAX_SCALE);
  const toSlider = (scale: number) =>
    valueToLogSlider(scale, MINDMAP_ZOOM_MIN_SCALE, MINDMAP_ZOOM_MAX_SCALE);

  it("keeps the range bounds", () => {
    expect(MINDMAP_ZOOM_MIN_SCALE).toBe(0.14);
    expect(MINDMAP_ZOOM_MAX_SCALE).toBe(2.4);
  });

  it("maps slider positions to the pinned scales without rounding", () => {
    expect(toScale(0)).toBe(0.14);
    expect(toScale(25)).toBeCloseTo(0.284871391646583, 12);
    expect(toScale(50)).toBeCloseTo(0.5796550698475776, 12);
    expect(toScale(75)).toBeCloseTo(1.1794796173034048, 12);
    expect(toScale(100)).toBeCloseTo(2.4, 12);
  });

  it("maps scales back to the pinned slider positions", () => {
    expect(toSlider(0.5)).toBeCloseTo(44.79778721199392, 10);
    expect(toSlider(1.1)).toBeCloseTo(72.54491796850368, 10);
  });

  it("clamps out-of-range scales onto the slider ends", () => {
    expect(toSlider(0.05)).toBe(0);
    expect(toSlider(9)).toBeCloseTo(100, 10);
  });

  it("round-trips scale and slider position", () => {
    for (const t of [0, 25, 50, 75, 100]) {
      expect(toSlider(toScale(t))).toBeCloseTo(t, 5);
    }
  });
});

describe("logRange", () => {
  it("is ln(max / min)", () => {
    expect(logRange(6, 960)).toBeCloseTo(5.075173815233827, 12);
    expect(logRange(0.14, 2.4)).toBeCloseTo(2.841581593726733, 12);
  });
});
