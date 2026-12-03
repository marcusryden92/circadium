import { configureStore } from "@reduxjs/toolkit";
import calendarSourceSlice from "./slices/calendarSourceSlice";
import engineOutputSlice from "./slices/engineOutputSlice";
import userReducer from "./slices/userSlice";
import schedulingSettingsSlice from "./slices/schedulingSettingsSlice";
import externalCalendarSlice from "./slices/externalCalendarSlice";
import occurrenceCompletionsSlice from "./slices/occurrenceCompletionsSlice";
import habitsSlice from "./slices/habitsSlice";
import toastSlice from "./slices/toastSlice";
import syncStatusSlice from "./slices/syncStatusSlice";

// Factory, not a singleton: each host (web StoreProvider now, mobile later)
// creates its own store. The web StoreProvider owns the single instance per
// mount.
export const makeStore = () =>
  configureStore({
    reducer: {
      user: userReducer,
      calendarSource: calendarSourceSlice.reducer,
      engineOutput: engineOutputSlice.reducer,
      schedulingSettings: schedulingSettingsSlice.reducer,
      externalCalendar: externalCalendarSlice.reducer,
      occurrenceCompletions: occurrenceCompletionsSlice.reducer,
      habits: habitsSlice.reducer,
      toasts: toastSlice.reducer,
      syncStatus: syncStatusSlice.reducer,
    },
  });

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];
