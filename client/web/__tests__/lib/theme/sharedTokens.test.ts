import * as shared from "@circadium/shared/theme/tokens";
import * as effects from "@/lib/theme/effects";
import * as scales from "@/lib/theme/scales";

const mockThemes: Record<string, unknown>[] = [];
jest.mock("@vanilla-extract/css", () => ({
  createThemeContract: (contract: unknown) => contract,
  createTheme: (_contract: unknown, values: Record<string, unknown>) => {
    mockThemes.push(values);
    return "theme";
  },
}));

/** The one value that is not a plain color on web. */
const DARK_MODAL_ON_WEB =
  "color-mix(in srgb, hsl(225, 10%, 30%) 80%, transparent)";

function pick(theme: Record<string, unknown>, like: object) {
  return Object.fromEntries(Object.keys(like).map((key) => [key, theme[key]]));
}

describe("shared theme tokens", () => {
  beforeAll(() => {
    // Relative and with its extension: next/jest maps anything ending in
    // .css to a stub, and the alias does not resolve .css.ts paths.
    jest.requireActual("../../../lib/theme/themes.css.ts");
  });

  it("match web's light theme", () => {
    expect(pick(mockThemes[0], shared.light)).toEqual(shared.light);
  });

  it("match web's dark theme, the modal surface aside", () => {
    expect(pick(mockThemes[1], shared.dark)).toEqual({
      ...shared.dark,
      surface: { ...shared.dark.surface, modal: DARK_MODAL_ON_WEB },
    });
    expect(shared.dark.surface.modal).toBe("hsla(225, 10%, 30%, 0.8)");
  });

  it("match web's scales and alpha steps", () => {
    expect(shared.space).toEqual(scales.space);
    expect(shared.radii).toEqual(scales.radii);
    expect(shared.borderWidth).toEqual(scales.borderWidth);
    expect(shared.colorMixAlpha).toEqual(effects.colorMixAlpha);
  });
});
