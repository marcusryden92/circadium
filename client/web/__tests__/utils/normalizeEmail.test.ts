import { normalizeEmail } from "@/utils/normalizeEmail";

describe("normalizeEmail", () => {
  it("trims surrounding whitespace and lower-cases", () => {
    expect(normalizeEmail("  Ada@Example.COM \n")).toBe("ada@example.com");
  });

  it("leaves an already normal address unchanged", () => {
    expect(normalizeEmail("ada@example.com")).toBe("ada@example.com");
  });

  it("turns a blank input into an empty string", () => {
    expect(normalizeEmail("   ")).toBe("");
  });
});
