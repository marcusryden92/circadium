"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import clsx from "clsx";
import TaskList from "@/components/tasks/TaskList";
import RootTaskListWrapper from "@/components/tasks/task-item-subcomponents/RootTaskListWrapper";
import AddSubtask from "@/components/tasks/task-item-subcomponents/AddSubtask";
import { useDraggableContext } from "@/components/draggable/DraggableContext";
import { useIsMobile } from "@/hooks/useIsMobile";
import { BottomSheet } from "@/components/ui";
import { useIsCalendarLoaded } from "@/hooks/useCalendarData";
import { usePlannerView } from "@/hooks/usePlannerView";
import { getRootParentId } from "@circadium/shared/domain/goalPageHandlers";
import { plannerHasFlexibleRecurrence } from "@circadium/shared/domain/planRecurrence";
import { isActive } from "@circadium/shared/domain/plannerLifecycle";
import { useItem } from "../_components/ItemContext";
import { EditDrawer } from "./_components/EditDrawer";
import { RecurringGoalCompletionBar } from "../_components/RecurringCompletion";
import {
  layout,
  treePane,
  drawerSlot,
  drawerSlotOpen,
  drawerSheetFill,
  card,
  cardBody,
  legacyCardDisabled,
} from "./page.css";

export default function ItemSubtasksPage() {
  const { item, totalSubtasks } = useItem();
  const { focusedTask, setFocusedTask } = useDraggableContext();
  const planner = usePlannerView();
  const isLoaded = useIsCalendarLoaded();
  const isMobile = useIsMobile();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isGoal = item.plannerType === "goal";

  // Deep link from the calendar: ?focus=<subId> opens the edit drawer on that
  // subtask, then strips the param so back/refresh don't re-open it. Gated on
  // isLoaded so a hard refresh doesn't validate against an empty planner.
  const focusParam = searchParams.get("focus");
  useEffect(() => {
    if (!focusParam || !isLoaded) return;
    if (
      focusParam !== item.id &&
      getRootParentId(planner, focusParam) === item.id
    ) {
      setFocusedTask(focusParam);
    }
    router.replace(pathname, { scroll: false });
  }, [
    focusParam,
    isLoaded,
    planner,
    item.id,
    setFocusedTask,
    router,
    pathname,
  ]);

  if (!isGoal) {
    return <div className={`${card} ${legacyCardDisabled}`} />;
  }

  const drawerOpen = !!focusedTask;
  // A repeating goal is completed period by period, and no period counts
  // while it is set aside, so the per-period completion is offered only on
  // an active one; its steps stay editable either way.
  const showPeriodCompletion =
    plannerHasFlexibleRecurrence(item) && isActive(item);

  return (
    <div className={layout}>
      <div className={treePane}>
        {showPeriodCompletion && <RecurringGoalCompletionBar goal={item} />}
        <div className={`${card} ${cardBody}`}>
          <RootTaskListWrapper subtasksLength={totalSubtasks}>
            <TaskList id={item.id} />
          </RootTaskListWrapper>
          <AddSubtask task={item} parentId={item.id} isMainParent />
        </div>
      </div>
      {isMobile ? (
        <BottomSheet
          open={drawerOpen}
          onOpenChange={(next) => {
            if (!next) setFocusedTask(null);
          }}
          title="Edit subtask"
          hideTitle
          flush
        >
          <div className={drawerSheetFill}>{drawerOpen && <EditDrawer />}</div>
        </BottomSheet>
      ) : (
        <div className={clsx(drawerSlot, drawerOpen && drawerSlotOpen)}>
          {drawerOpen && <EditDrawer />}
        </div>
      )}
    </div>
  );
}
