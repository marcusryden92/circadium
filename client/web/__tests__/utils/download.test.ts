import { downloadJson } from "@/utils/download";

describe("downloadJson", () => {
  it("clicks an attached anchor with the filename, then removes it", () => {
    const revokeObjectURL = jest.fn();
    Object.assign(URL, {
      createObjectURL: jest.fn(() => "blob:x"),
      revokeObjectURL,
    });
    let attachedAtClick = false;
    const click = jest
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(function (this: HTMLAnchorElement) {
        attachedAtClick = document.body.contains(this);
      });

    downloadJson({ a: 1 }, "out.json");

    const anchor = click.mock.contexts[0] as HTMLAnchorElement;
    expect(attachedAtClick).toBe(true);
    expect(anchor.download).toBe("out.json");
    expect(document.body.contains(anchor)).toBe(false);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:x");
  });
});
