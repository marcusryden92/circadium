import { pluralize } from "@/utils/pluralize";

describe("pluralize", () => {
  it("returns the singular for exactly one", () => {
    expect(pluralize(1, "item")).toBe("item");
  });

  it("appends an s for any other count", () => {
    expect(pluralize(0, "item")).toBe("items");
    expect(pluralize(2, "item")).toBe("items");
    expect(pluralize(-1, "item")).toBe("items");
  });

  it("uses the given plural when the word is irregular", () => {
    expect(pluralize(1, "category", "categories")).toBe("category");
    expect(pluralize(3, "category", "categories")).toBe("categories");
  });
});
