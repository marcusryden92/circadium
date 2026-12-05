"use client";

import { useSelector } from "react-redux";
import type { RootState } from "@circadium/shared/state/store";

// One hook per field, so a component subscribes only to what it reads: a
// regen that replaces the engine output does not re-render a component that
// only needs the week start day. Read calendar state through these rather
// than whole-slice selectors.

export const usePlanner = () =>
  useSelector((state: RootState) => state.calendarSource.planner);

// Every row, non-active ones included. Read this, never usePlanner, where
// code builds a new planner array to write back (a filtered read written
// back would delete the hidden rows), where cycle legality is checked (it
// must see the full logical order), for the sync, and for the views of
// non-active items.
export const useAllPlanner = () =>
  useSelector((state: RootState) => state.calendarSource.planner);

export const useTemplate = () =>
  useSelector((state: RootState) => state.calendarSource.template);

export const useCategories = () =>
  useSelector((state: RootState) => state.calendarSource.categories);

export const useQueues = () =>
  useSelector((state: RootState) => state.calendarSource.queues);

export const useDependencies = () =>
  useSelector((state: RootState) => state.calendarSource.dependencies);

// True once the initial server snapshot has hydrated Redux. Consumers that
// commit against prev-state (onboarding) must wait for this — an update
// dispatched before hydration is wholesale-replaced when the fetch lands.
export const useIsCalendarLoaded = () =>
  useSelector((state: RootState) => state.calendarSource.isLoaded);

export const useCalendarEvents = () =>
  useSelector((state: RootState) => state.engineOutput.calendar);

export const useCategoryEvents = () =>
  useSelector((state: RootState) => state.engineOutput.categoryEvents);

export const useTravelEvents = () =>
  useSelector((state: RootState) => state.engineOutput.travelEvents);

export const useEngineMessages = () =>
  useSelector((state: RootState) => state.engineOutput.engineMessages);

export const useWeekStartDay = () =>
  useSelector((state: RootState) => state.schedulingSettings.weekStartDay);

export const useLocations = () =>
  useSelector((state: RootState) => state.schedulingSettings.locations);

export const useExternalSources = () =>
  useSelector((state: RootState) => state.externalCalendar.sources);

export const useExternalEvents = () =>
  useSelector((state: RootState) => state.externalCalendar.events);
