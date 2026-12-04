import {
  toggleSetMember,
  upsertById,
} from "@circadium/shared/domain/generalUtils";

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

describe("upsertById", () => {
  it("appends a row whose id is absent", () => {
    const list = [{ id: "a", v: 1 }];
    expect(upsertById(list, { id: "b", v: 2 })).toEqual([
      { id: "a", v: 1 },
      { id: "b", v: 2 },
    ]);
  });

  it("replaces the row with the same id in place", () => {
    const list = [
      { id: "a", v: 1 },
      { id: "b", v: 2 },
    ];
    expect(upsertById(list, { id: "a", v: 9 })).toEqual([
      { id: "a", v: 9 },
      { id: "b", v: 2 },
    ]);
  });

  it("returns a new array and leaves the input alone", () => {
    const list = [{ id: "a", v: 1 }];
    const out = upsertById(list, { id: "a", v: 2 });
    expect(out).not.toBe(list);
    expect(list).toEqual([{ id: "a", v: 1 }]);
  });
});
