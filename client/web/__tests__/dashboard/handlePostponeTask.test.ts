import { handlePostponeTask } from "@/utils/calendarEventHandlers";
import type { Planner, SimpleEvent } from "@/types/prisma";

const planner = (id: string, parentId: string | null = null) =>
  ({ id, title: id, parentId, plannerType: "task" }) as Planner;
const calEvent = (id: string) => ({ id }) as SimpleEvent;

describe("handlePostponeTask", () => {
  it("counts the postpone on the item's root and frees the tile in one update", () => {
    const updateAll = jest.fn();
    handlePostponeTask({ id: "S|chunk:2", title: "Step" }, [], updateAll);

    expect(updateAll).toHaveBeenCalledTimes(1);
    const [plannerUpdate, calendarUpdate] = updateAll.mock.calls[0];

    const rows = [planner("G"), planner("S", "G"), planner("Other")];
    const next = (plannerUpdate as (p: Planner[]) => Planner[])(rows);
    expect(next.find((r) => r.id === "G")?.postponeCount).toBe(1);
    expect(next.find((r) => r.id === "Other")).toBe(rows[2]);

    const events = [calEvent("S|chunk:2"), calEvent("S|chunk:3")];
    const left = (calendarUpdate as (c: SimpleEvent[]) => SimpleEvent[])(
      events,
    );
    expect(left.map((e) => e.id)).toEqual(["S|chunk:3"]);
    expect(updateAll.mock.calls[0][6]).toEqual({ label: "postpone “Step”" });
  });
});
