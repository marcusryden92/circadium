"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { v4 as uuidv4 } from "uuid";
import {
  useCalendarUserId,
  useCalendarActions,
} from "@/context/CalendarProvider";
import {
  useCategories,
  useTemplate,
  useLocations,
  useIsCalendarLoaded,
} from "@/hooks/useCalendarData";
import type { EventTemplate } from "@/types/prisma";
import { completeOnboarding } from "@/lib/api/profile";
import {
  reconcileRoleCategories,
  prefillRoleSelections,
  type RoleSelection,
} from "./_lib/starterCategories";
import {
  buildWeekTemplates,
  reconcileWeekTemplateRows,
  weekFormFromState,
  DEFAULT_WEEK,
  type WeekUIState,
} from "./_lib/weekTemplates";
import { applyWorkCategory, clearWorkCategoryWindows } from "./_lib/workCategory";
import { findByName, normalizeName } from "./_lib/nameMatching";
import {
  applyBrainDump,
  fromCommittedMap,
  snapshotDump,
  toCommittedMap,
  type CommittedDump,
  type DumpItem,
} from "./_lib/brainDumpRows";
import {
  loadProgress,
  saveProgress,
  clearProgress,
  type StoredProgress,
} from "./_lib/onboardingProgress";
import {
  nextStepIndex,
  prevStepIndex,
  STEP,
  TOTAL_STEPS,
} from "./_lib/onboardingSteps";
import { historyMessages } from "@circadium/shared/domain/historyMessages";
import { captureEvent } from "@/utils/analytics";
import { clamp } from "@/utils/clamp";
import { BrainDumpStep } from "./_steps/BrainDumpStep";
import { PrioritiesStep } from "./_steps/PrioritiesStep";
import { OnboardingAIStep } from "./_steps/OnboardingAIStep";
import { RolesStep } from "./_steps/RolesStep";
import { WeekStep } from "./_steps/WeekStep";
import { CalendarsStep } from "./_steps/CalendarsStep";
import { RevealStep } from "./_steps/RevealStep";

export function OnboardingFlow({ onComplete }: { onComplete: () => void }) {
  const router = useRouter();
  const userId = useCalendarUserId();
  const categories = useCategories();
  const template = useTemplate();
  const locations = useLocations();
  const isLoaded = useIsCalendarLoaded();
  const { updateAll, updatePlannerArray } = useCalendarActions();

  // Parsed once per mount; every initializer below reads from this instead of
  // re-reading localStorage.
  const [initialProgress] = useState<StoredProgress | null>(() =>
    loadProgress(userId),
  );

  // Resume where the user left off; steps are non-destructive so a stale index
  // is harmless.
  const [stepIndex, setStepIndex] = useState<number>(() => {
    if (initialProgress && typeof initialProgress.stepIndex === "number") {
      return clamp(initialProgress.stepIndex, 0, TOTAL_STEPS - 1);
    }
    return STEP.capture;
  });

  // Brain-dump jots; the id on each becomes the Planner row id (idempotency
  // key), so re-committing on Back/forward upserts instead of duplicating.
  const [dumpItems, setDumpItems] = useState<DumpItem[]>(
    () => initialProgress?.dumpItems ?? [],
  );
  const [roles, setRoles] = useState<RoleSelection[]>([]);
  const [week, setWeek] = useState<WeekUIState>(
    () => initialProgress?.week ?? DEFAULT_WEEK,
  );

  const [finishing, setFinishing] = useState(false);

  // Set when the assistant can't help this session (turning it on failed, or
  // a turn failed before it drafted anything). The assistant step then shows
  // the preset roles picker instead. Not persisted: a reload tries the
  // assistant again.
  const [aiFallback, setAiFallback] = useState(false);

  // What this flow committed, so re-committing (Back/forward, or a resumed
  // session) reconciles instead of stacking duplicates. Roles and week track
  // owned ids for removal/replace; the dump tracks a per-id snapshot so a
  // re-commit only overwrites fields the user actually re-edited.
  const roleCommittedIds = useRef<Set<string>>(
    new Set(initialProgress?.roleCommittedIds ?? []),
  );
  const weekTemplateIds = useRef<Set<string>>(
    new Set(initialProgress?.weekTemplateIds ?? []),
  );
  const weekWorkApplied = useRef<boolean>(
    initialProgress?.weekWorkApplied ?? false,
  );
  const dumpCommitted = useRef<Map<string, CommittedDump>>(
    toCommittedMap(initialProgress?.dumpCommitted ?? []),
  );
  const aiConversationId = useRef<string | null>(
    initialProgress?.aiConversationId ?? null,
  );

  // Touched flags gate the data-driven prefills: once the user has edited a
  // step's state, a late-arriving snapshot must not overwrite it.
  const rolesTouched = useRef(false);
  const weekTouched = useRef(initialProgress?.week != null);

  const handleRolesChange = useCallback((next: RoleSelection[]) => {
    rolesTouched.current = true;
    setRoles(next);
  }, []);
  const handleWeekChange = useCallback((next: WeekUIState) => {
    weekTouched.current = true;
    setWeek(next);
  }, []);

  // Prefill the fallback roles picker from existing top-level categories
  // (roles an earlier assistant pass saved, or a returning user's) once both
  // the fallback is showing and the snapshot has hydrated. Without this the
  // picker renders empty and a Continue would deselect-and-delete every role
  // the flow owns.
  const rolesPrefilled = useRef(false);
  useEffect(() => {
    if (!aiFallback || !isLoaded || rolesPrefilled.current) return;
    rolesPrefilled.current = true;
    if (rolesTouched.current) return;
    const prefill = prefillRoleSelections(categories);
    if (prefill.length > 0) setRoles(prefill);
  }, [aiFallback, isLoaded, categories]);

  // Auto-pick a location named "Work" for the work hours the first time one
  // exists; the flow never asks for a location. Never fires once the user has
  // edited the sleep-and-work form.
  const workLocationAutoPicked = useRef(initialProgress?.week != null);
  useEffect(() => {
    if (workLocationAutoPicked.current || weekTouched.current) return;
    const workLocation = findByName(locations, "work");
    if (!workLocation) return;
    workLocationAutoPicked.current = true;
    setWeek((prev) =>
      prev.workLocationId ? prev : { ...prev, workLocationId: workLocation.id },
    );
  }, [locations]);

  const persistProgress = useCallback(
    (step: number) => {
      saveProgress(userId, {
        version: 7,
        stepIndex: step,
        roleCommittedIds: [...roleCommittedIds.current],
        weekTemplateIds: [...weekTemplateIds.current],
        week: weekTouched.current ? week : null,
        weekWorkApplied: weekWorkApplied.current,
        dumpItems,
        dumpCommitted: fromCommittedMap(dumpCommitted.current),
        aiConversationId: aiConversationId.current,
      });
    },
    [dumpItems, week, userId],
  );

  useEffect(() => {
    persistProgress(stepIndex);
  }, [stepIndex, persistProgress]);

  const handleAiConversationIdChange = useCallback(
    (id: string | null) => {
      if (aiConversationId.current === id) return;
      aiConversationId.current = id;
      persistProgress(stepIndex);
    },
    [persistProgress, stepIndex],
  );

  const handleAssistantUnavailable = useCallback(() => setAiFallback(true), []);

  const hasJots = dumpItems.length > 0;

  const goNext = useCallback(
    (withJots: boolean = hasJots) => {
      captureEvent("onboarding_step_completed", { step: stepIndex });
      setStepIndex((i) => nextStepIndex(i, withJots));
    },
    [stepIndex, hasJots],
  );
  const goBack = useCallback(
    () => setStepIndex((i) => prevStepIndex(i, hasJots)),
    [hasJots],
  );
  // Stable while a step is showing: the assistant folds its onSaved into the
  // save callback it reports, so an inline arrow would churn that report.
  const advance = useCallback(() => goNext(), [goNext]);

  const commitBrainDump = useCallback(
    (items: DumpItem[]) => {
      const nowIso = new Date().toISOString();
      const prevCommitted = dumpCommitted.current;
      updatePlannerArray(
        (prev) => applyBrainDump(prev, items, prevCommitted, userId, nowIso),
        historyMessages.onboarding.commit,
      );
      dumpCommitted.current = toCommittedMap(snapshotDump(items));
    },
    [updatePlannerArray, userId],
  );

  const commitRoles = useCallback(() => {
    const nowIso = new Date().toISOString();
    // A stable candidate id per selection keeps the reconcile deterministic;
    // the whole reconcile runs here (against the provider's current
    // categories) so the owned-id set advances in the same synchronous pass —
    // no side effects inside a state updater. Safe because commits are gated
    // on isLoaded and this flow is the only categories writer while the
    // overlay is up.
    const candidateIds = new Map(
      roles.map((r) => [normalizeName(r.name), uuidv4()] as const),
    );
    const { categories: nextCategories, ownedIds } = reconcileRoleCategories(
      categories,
      roles,
      roleCommittedIds.current,
      candidateIds,
      userId,
      nowIso,
    );
    roleCommittedIds.current = ownedIds;
    updateAll(undefined, undefined, undefined, nextCategories, undefined, undefined, {
      label: historyMessages.onboarding.commit,
    });
  }, [roles, categories, updateAll, userId]);

  const commitWeek = useCallback(() => {
    // Sleep defaults to a location named "Home" when the user has one —
    // mirrors the Work-location auto-pick. Absent a Home location, it stays
    // Anywhere (null).
    const homeLocationId = findByName(locations, "home")?.id ?? null;
    const form = weekFormFromState(week, homeLocationId);
    const nowIso = new Date().toISOString();
    // Mint templates outside the updater, reusing the previously committed row
    // for any unchanged block so a Back/forward pass produces an empty diff
    // instead of a delete+create per block.
    const prevOwned = weekTemplateIds.current;
    const prevOwnedRows = template.filter((t) => prevOwned.has(t.id));
    const built = reconcileWeekTemplateRows(
      prevOwnedRows,
      buildWeekTemplates(form, userId, nowIso),
    );
    weekTemplateIds.current = new Set(built.map((t) => t.id));
    const templateUpdater = (prev: EventTemplate[]) => [
      ...prev.filter((t) => !prevOwned.has(t.id)),
      ...built,
    ];
    // Sleep rides as a template; work hours become windows on the work
    // category (an existing one the assistant or the user made, matched by
    // name, else Professional > Work). Disabling work after a commit clears
    // the windows this flow applied — the reconcile has to work in both
    // directions. Both go in one updateAll so they share a regen.
    const hasWork = Boolean(form.work && form.work.days.length > 0);
    updateAll(
      undefined,
      undefined,
      templateUpdater,
      hasWork
        ? (prev) => applyWorkCategory(prev, form.work, userId, nowIso)
        : weekWorkApplied.current
          ? (prev) => clearWorkCategoryWindows(prev, nowIso)
          : undefined,
      undefined,
      undefined,
      { label: historyMessages.onboarding.commit },
    );
    weekWorkApplied.current = hasWork;
  }, [week, template, locations, updateAll, userId]);

  const finish = useCallback(
    async (destination?: string) => {
      setFinishing(true);
      captureEvent("onboarding_finished", {
        atStep: stepIndex,
        skippedFromWelcome: stepIndex === STEP.capture,
        assistantFallback: aiFallback,
      });
      let stamped = false;
      try {
        await completeOnboarding();
        stamped = true;
      } catch {
        // Don't trap the user if the stamp fails; every surface this flow
        // sets up (capture, roles, sleep, work hours) is reachable on its own.
      }
      // Only clear progress once the stamp landed — otherwise the server gate
      // re-shows onboarding on the next load, and we want it to resume where
      // the user was (with their jots) rather than restart from scratch.
      if (stamped) {
        clearProgress(userId);
      }
      if (destination) router.push(destination);
      onComplete();
    },
    [onComplete, userId, stepIndex, aiFallback, router],
  );

  switch (stepIndex) {
    case STEP.capture:
      return (
        <BrainDumpStep
          stepIndex={STEP.capture}
          totalSteps={TOTAL_STEPS}
          items={dumpItems}
          onChange={setDumpItems}
          continueDisabled={!isLoaded}
          onContinue={(items) => {
            setDumpItems(items);
            commitBrainDump(items);
            goNext(items.length > 0);
          }}
          onSkipSetup={() => void finish()}
          finishing={finishing}
        />
      );
    case STEP.priorities:
      return (
        <PrioritiesStep
          stepIndex={STEP.priorities}
          totalSteps={TOTAL_STEPS}
          items={dumpItems}
          onChange={setDumpItems}
          onBack={goBack}
          continueDisabled={!isLoaded}
          onContinue={() => {
            commitBrainDump(dumpItems);
            goNext();
          }}
        />
      );
    case STEP.rhythm:
      return (
        <WeekStep
          stepIndex={STEP.rhythm}
          totalSteps={TOTAL_STEPS}
          value={week}
          onChange={handleWeekChange}
          onBack={goBack}
          continueDisabled={!isLoaded}
          onContinue={() => {
            commitWeek();
            goNext();
          }}
          onSkip={advance}
        />
      );
    case STEP.calendars:
      return (
        <CalendarsStep
          stepIndex={STEP.calendars}
          totalSteps={TOTAL_STEPS}
          onBack={goBack}
          onContinue={advance}
          onBeforeConnect={() => persistProgress(STEP.calendars)}
        />
      );
    case STEP.assistant:
      return aiFallback ? (
        <RolesStep
          stepIndex={STEP.assistant}
          totalSteps={TOTAL_STEPS}
          selections={roles}
          onChange={handleRolesChange}
          onBack={goBack}
          continueDisabled={!isLoaded}
          onContinue={() => {
            commitRoles();
            goNext();
          }}
          onSkip={advance}
        />
      ) : (
        <OnboardingAIStep
          stepIndex={STEP.assistant}
          totalSteps={TOTAL_STEPS}
          onBack={goBack}
          onContinue={advance}
          resumeConversationId={aiConversationId.current}
          onConversationIdChange={handleAiConversationIdChange}
          onUnavailable={handleAssistantUnavailable}
        />
      );
    default:
      return (
        <RevealStep
          stepIndex={STEP.reveal}
          totalSteps={TOTAL_STEPS}
          onBack={goBack}
          onFinish={() => void finish("/calendar")}
          finishing={finishing}
        />
      );
  }
}
