"use client";

import { useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import { updateSchedulingPreferences } from "@/lib/api/scheduling";
import { useServerAction } from "@/hooks/useServerAction";
import { setDefaultTransportMode } from "@circadium/shared/state/slices/schedulingSettingsSlice";
import type { AppDispatch, RootState } from "@circadium/shared/state/store";
import type { TransportMode } from "@/types/prisma";

type Options = {
  // Shown in `status` after a save lands; omit to stay silent on success.
  successMessage?: string;
};

/**
 * The default transport mode and the one way to change it: the store updates
 * at once, the preference is saved, and a failed save puts the previous mode
 * back and leaves its error in `status`.
 */
export function useTransportModeSetting({ successMessage }: Options = {}) {
  const dispatch = useDispatch<AppDispatch>();
  const transportMode = useSelector(
    (state: RootState) => state.schedulingSettings.defaultTransportMode,
  );

  const save = useCallback(async (mode: TransportMode) => {
    await updateSchedulingPreferences({ defaultTransportMode: mode });
    return mode;
  }, []);

  const { run, status, isPending, setSuccess, clear } = useServerAction(save);

  const changeTransportMode = async (mode: TransportMode) => {
    if (mode === transportMode) return;
    const previous = transportMode;
    dispatch(setDefaultTransportMode(mode));
    clear();
    const result = await run(mode);
    if (result === undefined) {
      dispatch(setDefaultTransportMode(previous));
      return;
    }
    if (successMessage) setSuccess(successMessage);
  };

  return { transportMode, changeTransportMode, status, isPending };
}
