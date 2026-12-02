"use client";

import { useCallback } from "react";
import type { AppDispatch } from "@/redux/store";
import { refreshCalendarState } from "@/redux/thunks/calendarThunks";
import { captureEvent } from "@/utils/analytics";

const useManuallyRefreshCalendar = (dispatch: AppDispatch) =>
  useCallback(() => {
    captureEvent("calendar_refreshed");
    void dispatch(refreshCalendarState());
  }, [dispatch]);

export default useManuallyRefreshCalendar;
