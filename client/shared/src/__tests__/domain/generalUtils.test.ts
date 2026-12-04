import { toggleSetMember } from "@circadium/shared/domain/generalUtils";

describe("toggleSetMember", () => {
  it("adds a missing member", () => {
    expect([...toggleSetMember(new Set(["a"]), "b")]).toEqual(["a", "b"]);
  });

  it("removes a present member", () => {
    expect([...toggleSetMember(new Set(["a", "b"]), "a")]).toEqual(["b"]);
  });

  it("returns a new set and leaves the input alone", () => {
    const input = new Set(["a"]);
    const out = toggleSetMember(input, "a");
    expect(out).not.toBe(input);
    expect([...input]).toEqual(["a"]);
  });
});
