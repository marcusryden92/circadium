import {
  hasUsableMinutes,
  travelPairKey,
} from "@circadium/shared/domain/travelTime";

const minutes = {
  googleRushHourMinutes: 10,
  googleRegularMinutes: 8,
  googleNightMinutes: 6,
  customRushHourMinutes: null,
  customRegularMinutes: null,
  customNightMinutes: null,
};

describe("travelPairKey", () => {
  it("is directional", () => {
    expect(travelPairKey("a", "b")).toBe("a->b");
    expect(travelPairKey("b", "a")).toBe("b->a");
  });
});

describe("hasUsableMinutes", () => {
  it("accepts a routable pair", () => {
    expect(hasUsableMinutes({ ...minutes, unroutable: false })).toBe(true);
  });

  it("rejects an unroutable pair without an override", () => {
    expect(hasUsableMinutes({ ...minutes, unroutable: true })).toBe(false);
  });

  it("accepts an unroutable pair the user filled in", () => {
    expect(
      hasUsableMinutes({
        ...minutes,
        customRegularMinutes: 12,
        unroutable: true,
      }),
    ).toBe(true);
  });
});
