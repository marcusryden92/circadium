import { isEditableTarget } from "@/utils/isEditableTarget";

describe("isEditableTarget", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("is true for fields and elements inside them", () => {
    document.body.innerHTML =
      '<input id="a"><textarea id="b"></textarea><select id="c"></select>';
    expect(isEditableTarget(document.getElementById("a"))).toBe(true);
    expect(isEditableTarget(document.getElementById("b"))).toBe(true);
    expect(isEditableTarget(document.getElementById("c"))).toBe(true);
  });

  it("is true for an option inside a select", () => {
    document.body.innerHTML = "<select><option id='o'>x</option></select>";
    expect(isEditableTarget(document.getElementById("o"))).toBe(true);
  });

  it("is true for contentEditable content", () => {
    const el = document.createElement("div");
    Object.defineProperty(el, "isContentEditable", { value: true });
    expect(isEditableTarget(el)).toBe(true);
  });

  it("is false for plain elements and non-elements", () => {
    document.body.innerHTML = '<button id="b"></button>';
    expect(isEditableTarget(document.getElementById("b"))).toBe(false);
    expect(isEditableTarget(null)).toBe(false);
    expect(isEditableTarget(window)).toBe(false);
  });
});
