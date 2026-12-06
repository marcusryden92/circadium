import {
  clampZoom,
  fitWeekZoom,
  parseGraphViewState,
  zoomToPxPerDay,
} from "@/app/(protected)/graph/_lib/graphViewState";
import {
  ZOOM_MIN_PX_PER_DAY,
  ZOOM_MAX_PX_PER_DAY,
} from "@/app/(protected)/graph/_lib/graphModel";

describe("graph zoom slider", () => {
  it("clamps a slider position to 0..100", () => {
    expect(clampZoom(-5)).toBe(0);
    expect(clampZoom(42.5)).toBe(42.5);
    expect(clampZoom(130)).toBe(100);
  });

  it("maps the slider ends onto the zoom range in whole px per day", () => {
    expect(zoomToPxPerDay(0)).toBe(ZOOM_MIN_PX_PER_DAY);
    expect(zoomToPxPerDay(100)).toBe(ZOOM_MAX_PX_PER_DAY);
    expect(Number.isInteger(zoomToPxPerDay(37))).toBe(true);
  });

  it("fits a week into the viewport width", () => {
    expect(zoomToPxPerDay(fitWeekZoom(7 * 120))).toBe(120);
  });
});

describe("parseGraphViewState", () => {
  it("keeps the well-typed fields and clamps the zoom", () => {
    expect(
      parseGraphViewState(
        JSON.stringify({
          zoom: 140,
          showCompleted: true,
          showLooseTasks: "yes",
          leafView: false,
          hoverLabels: 1,
          markers: { hour: false, week: "no", decade: true },
        }),
      ),
    ).toEqual({
      zoom: 100,
      showCompleted: true,
      leafView: false,
      markers: { hour: false },
    });
  });

  it("reports an empty markers patch when the markers object has nothing usable", () => {
    expect(parseGraphViewState(JSON.stringify({ markers: {} }))).toEqual({
      markers: {},
    });
  });

  it("yields nothing for a malformed or null blob", () => {
    expect(parseGraphViewState("{not json")).toEqual({});
    expect(parseGraphViewState("null")).toEqual({});
  });
});
