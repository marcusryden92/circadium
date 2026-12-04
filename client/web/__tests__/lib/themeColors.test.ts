/**
 * @jest-environment node
 */
import { categoryGradient } from "@/lib/theme/categoryColor";
import { windowPinstripe } from "@/lib/theme/effects";

describe("categoryGradient", () => {
  it("fades a hex color to 80% with color-mix", () => {
    expect(categoryGradient("#3b82f6")).toBe(
      "linear-gradient(90deg, #3b82f6, color-mix(in srgb, #3b82f6 80%, transparent))",
    );
  });

  it("keeps a theme variable intact instead of appending a hex alpha", () => {
    expect(categoryGradient("var(--accent)")).toBe(
      "linear-gradient(90deg, var(--accent), color-mix(in srgb, var(--accent) 80%, transparent))",
    );
  });
});

describe("windowPinstripe", () => {
  it("draws 1.5px stripes after a 6px gap over the fill by default", () => {
    expect(windowPinstripe("#f00", "white")).toBe(
      "repeating-linear-gradient(45deg, transparent 0 6px, #f00 6px 7.5px), white",
    );
  });

  it("takes a tighter gap", () => {
    expect(windowPinstripe("#f00", "white", 5)).toBe(
      "repeating-linear-gradient(45deg, transparent 0 5px, #f00 5px 6.5px), white",
    );
  });
});
