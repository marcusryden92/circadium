import type { KeyboardEvent } from "react";
import { act, renderHook } from "@testing-library/react";

import {
  useListKeyboardNav,
  type ListKeyboardNavOptions,
} from "@/hooks/useListKeyboardNav";

const ITEMS = ["a", "b", "c"];

function key(name: string) {
  return {
    key: name,
    preventDefault: jest.fn(),
  } as unknown as KeyboardEvent<HTMLElement>;
}

function setup(options?: ListKeyboardNavOptions, items: string[] = ITEMS) {
  const onSelect = jest.fn();
  const hook = renderHook(
    ({ list }) => useListKeyboardNav(list, onSelect, options),
    { initialProps: { list: items } },
  );
  const press = (name: string) =>
    act(() => hook.result.current.onKeyDown(key(name)));
  return { hook, onSelect, press };
}

describe("useListKeyboardNav", () => {
  it("clamps at both ends by default", () => {
    const { hook, press } = setup();
    press("ArrowDown");
    press("ArrowDown");
    press("ArrowDown");
    press("ArrowDown");
    expect(hook.result.current.activeIndex).toBe(2);
    press("ArrowUp");
    press("ArrowUp");
    press("ArrowUp");
    expect(hook.result.current.activeIndex).toBe(0);
  });

  it("starts with nothing highlighted and Enter takes the first row", () => {
    const { hook, onSelect, press } = setup();
    expect(hook.result.current.activeIndex).toBeNull();
    press("Enter");
    expect(onSelect).toHaveBeenCalledWith("a");
  });

  it("wraps from the last row to the first and back", () => {
    const { hook, press } = setup({ wrap: true, initialIndex: 0 });
    press("ArrowUp");
    expect(hook.result.current.activeIndex).toBe(2);
    press("ArrowDown");
    expect(hook.result.current.activeIndex).toBe(0);
  });

  it("wraps from an unset index: down lands on the first row, up on the last", () => {
    const down = setup({ wrap: true });
    down.press("ArrowDown");
    expect(down.hook.result.current.activeIndex).toBe(0);

    const up = setup({ wrap: true });
    up.press("ArrowUp");
    expect(up.hook.result.current.activeIndex).toBe(2);
  });

  it("highlights the first row from the start with initialIndex 0 and resets to it on new items", () => {
    const { hook, onSelect, press } = setup({ initialIndex: 0 });
    expect(hook.result.current.activeIndex).toBe(0);
    press("ArrowDown");
    expect(hook.result.current.activeIndex).toBe(1);
    hook.rerender({ list: ["x", "y"] });
    expect(hook.result.current.activeIndex).toBe(0);
    press("Enter");
    expect(onSelect).toHaveBeenCalledWith("x");
  });

  it("ignores keys on an empty list", () => {
    const { hook, press } = setup({ wrap: true, initialIndex: 0 }, []);
    press("ArrowDown");
    expect(hook.result.current.activeIndex).toBe(0);
  });
});
