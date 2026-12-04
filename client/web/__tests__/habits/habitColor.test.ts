import { habitColor } from "@/app/(protected)/habits/_utils/habitColor";

describe("habitColor", () => {
  it("prefers the habit's own color", () => {
    expect(habitColor({ color: "#111111" }, { color: "#222222" })).toBe(
      "#111111",
    );
  });

  it("falls back to the bucket color", () => {
    expect(habitColor({ color: null }, { color: "#222222" })).toBe("#222222");
  });

  it("uses the bucket color alone when there is no habit", () => {
    expect(habitColor(null, { color: "#222222" })).toBe("#222222");
  });

  it("is null when neither has a color", () => {
    expect(habitColor({ color: null }, undefined)).toBeNull();
    expect(habitColor(null, { color: null })).toBeNull();
  });
});
