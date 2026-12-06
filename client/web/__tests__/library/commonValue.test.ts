import { commonValue } from "@/app/(protected)/library/_lib/commonValue";

describe("commonValue", () => {
  const get = (p: { v: number | null }) => p.v;

  it("is null for an empty list", () => {
    expect(commonValue([], get)).toBeNull();
  });

  it("returns the shared value", () => {
    expect(commonValue([{ v: 3 }, { v: 3 }], get)).toBe(3);
  });

  it("is null when values differ", () => {
    expect(commonValue([{ v: 3 }, { v: 4 }], get)).toBeNull();
  });
});
