import {
  buildCaptureJot,
  DEFAULT_ITEM_DURATION_MINUTES,
  MIN_ITEM_DURATION_MINUTES,
  newPlannerRow,
} from "../../domain/plannerFactory";
import { fallbackCalendarColor } from "../../domain/calendarColors";
import { defaultReadyForType } from "../../domain/plannerReadiness";
import { PRIORITY_DEFAULT } from "../../domain/plannerPriority";

const USER_ID = "user-1";
const NOW = "2026-07-05T08:00:00.000Z";

describe("duration constants", () => {
  it("defaults a new task or plan to 30 minutes with a 15-minute floor", () => {
    expect(DEFAULT_ITEM_DURATION_MINUTES).toBe(30);
    expect(MIN_ITEM_DURATION_MINUTES).toBe(15);
  });
});

describe("newPlannerRow", () => {
  it("builds the library's new-item row", () => {
    expect(
      newPlannerRow({
        id: "item-1",
        title: "Write report",
        parentId: null,
        plannerType: "plan",
        isReady: defaultReadyForType("plan"),
        isTriaged: true,
        duration: 45,
        sortOrder: 0,
        priority: PRIORITY_DEFAULT,
        userId: USER_ID,
        color: fallbackCalendarColor("item-1"),
        useParentLocation: false,
        nowIso: NOW,
      }),
    ).toStrictEqual({
      id: "item-1",
      title: "Write report",
      parentId: null,
      plannerType: "plan",
      isReady: true,
      isTriaged: true,
      duration: 45,
      deadline: null,
      starts: null,
      recurrence: null,
      recurrenceExceptions: null,
      splitting: null,
      completedSegments: null,
      maxMinutesPerDay: null,
      childGapMinutes: null,
      earliestStartDate: null,
      allowedTimes: null,
      linkedItemId: null,
      notes: null,
      sortOrder: 0,
      completedStartTime: null,
      completedEndTime: null,
      priority: 4,
      userId: USER_ID,
      color: fallbackCalendarColor("item-1"),
      locationId: null,
      useParentLocation: false,
      categoryId: null,
      lifecycleState: "ACTIVE",
      archivedReason: null,
      pausedRemindAt: null,
      postponeCount: 0,
      parkPromptOptOut: false,
      trashedAt: null,
      createdAt: NOW,
      updatedAt: NOW,
    });
  });

  it("builds a subtask row that inherits its location and keeps a null readiness", () => {
    expect(
      newPlannerRow({
        id: "sub-1",
        title: " Draft ",
        parentId: "goal-1",
        plannerType: "goal",
        isReady: null,
        isTriaged: true,
        duration: 15,
        sortOrder: 2048,
        priority: 6,
        userId: USER_ID,
        color: "#abcdef",
        useParentLocation: true,
        nowIso: NOW,
      }),
    ).toStrictEqual({
      id: "sub-1",
      title: " Draft ",
      parentId: "goal-1",
      plannerType: "goal",
      isReady: null,
      isTriaged: true,
      duration: 15,
      deadline: null,
      starts: null,
      recurrence: null,
      recurrenceExceptions: null,
      splitting: null,
      completedSegments: null,
      maxMinutesPerDay: null,
      childGapMinutes: null,
      earliestStartDate: null,
      allowedTimes: null,
      linkedItemId: null,
      notes: null,
      sortOrder: 2048,
      completedStartTime: null,
      completedEndTime: null,
      priority: 6,
      userId: USER_ID,
      color: "#abcdef",
      locationId: null,
      useParentLocation: true,
      categoryId: null,
      lifecycleState: "ACTIVE",
      archivedReason: null,
      pausedRemindAt: null,
      postponeCount: 0,
      parkPromptOptOut: false,
      trashedAt: null,
      createdAt: NOW,
      updatedAt: NOW,
    });
  });
});

describe("buildCaptureJot", () => {
  it("builds the exact untriaged inbox row", () => {
    expect(
      buildCaptureJot({
        id: "jot-1",
        title: "Call the dentist",
        userId: USER_ID,
        nowIso: NOW,
      }),
    ).toStrictEqual({
      id: "jot-1",
      title: "Call the dentist",
      parentId: null,
      plannerType: "task",
      isReady: true,
      isTriaged: false,
      duration: 0,
      deadline: null,
      starts: null,
      recurrence: null,
      recurrenceExceptions: null,
      splitting: null,
      completedSegments: null,
      maxMinutesPerDay: null,
      childGapMinutes: null,
      earliestStartDate: null,
      allowedTimes: null,
      linkedItemId: null,
      notes: null,
      sortOrder: 0,
      completedStartTime: null,
      completedEndTime: null,
      priority: 4,
      userId: USER_ID,
      color: null,
      locationId: null,
      useParentLocation: false,
      categoryId: null,
      lifecycleState: "ACTIVE",
      archivedReason: null,
      pausedRemindAt: null,
      postponeCount: 0,
      parkPromptOptOut: false,
      trashedAt: null,
      createdAt: NOW,
      updatedAt: NOW,
    });
  });
});
