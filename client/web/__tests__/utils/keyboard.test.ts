import type { KeyboardEvent } from "react";
import { activateOnEnterOrSpace } from "@/utils/keyboard";

function press(key: string) {
  const preventDefault = jest.fn();
  return {
    event: { key, preventDefault } as unknown as KeyboardEvent,
    preventDefault,
  };
}

describe("activateOnEnterOrSpace", () => {
  it.each(["Enter", " "])("activates and prevents default on %j", (key) => {
    const activate = jest.fn();
    const { event, preventDefault } = press(key);
    activateOnEnterOrSpace(activate)(event);
    expect(activate).toHaveBeenCalledTimes(1);
    expect(preventDefault).toHaveBeenCalledTimes(1);
  });

  it("ignores other keys", () => {
    const activate = jest.fn();
    const { event, preventDefault } = press("a");
    activateOnEnterOrSpace(activate)(event);
    expect(activate).not.toHaveBeenCalled();
    expect(preventDefault).not.toHaveBeenCalled();
  });
});
