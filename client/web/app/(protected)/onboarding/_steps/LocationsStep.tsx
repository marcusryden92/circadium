"use client";

import { useState } from "react";
import { FieldStack, ResponsiveSegmentedControl } from "@/components/ui";
import { useLocations } from "@/hooks/useCalendarData";
import { useCreateLocation } from "@/hooks/useCreateLocation";
import { useFetchMissingTravelTimes } from "@/hooks/useFetchMissingTravelTimes";
import { useTransportModeSetting } from "@/hooks/useTransportModeSetting";
import { describeApiError } from "@/lib/api/errorMessage";
import { TRANSPORT_MODE_OPTIONS } from "@/utils/locations/transportModes";
import { hasEnoughLocationsForTravel } from "@/utils/locations/travelRefreshPolicy";
import type { SerializedLocation } from "@circadium/shared/state/slices/schedulingSettingsSlice";
import { StepFrame } from "../_components/StepFrame";
import { StepFooter } from "../_components/StepFooter";
import {
  LocationRows,
  patchRowByKey,
  type LocationRow,
} from "../_components/LocationRows";
import { incompleteRowsMessage } from "../_lib/locationRowRules";
import { fieldHelp, errorText } from "../onboarding.css";

type LocationsStepProps = {
  stepIndex: number;
  totalSteps: number;
  rows: LocationRow[];
  onRowsChange: (rows: LocationRow[]) => void;
  onBack: () => void;
  onContinue: () => void;
  onSkip: () => void;
  continueDisabled?: boolean;
};

export function LocationsStep({
  stepIndex,
  totalSteps,
  rows,
  onRowsChange,
  onBack,
  onContinue,
  onSkip,
  continueDisabled = false,
}: LocationsStepProps) {
  const locations = useLocations();
  const createLocation = useCreateLocation();
  const { fetchMissing } = useFetchMissingTravelTimes();
  const {
    transportMode,
    changeTransportMode,
    status: transportStatus,
  } = useTransportModeSetting();

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Best-effort: a failure here is not shown, the engine falls back to zero
  // travel and the Locations page can fetch again.
  const warmTravelTimes = (currentLocations: SerializedLocation[]) => {
    if (!hasEnoughLocationsForTravel(currentLocations.length)) return;
    void fetchMissing(transportMode);
  };

  const handleContinue = async () => {
    const incompleteMessage = incompleteRowsMessage(rows);
    if (incompleteMessage) {
      setError(incompleteMessage);
      return;
    }

    const toCreate = rows.filter(
      (r) => r.selected && !r.createdId && r.name.trim().length > 0,
    );
    if (toCreate.length === 0) {
      warmTravelTimes(locations);
      onContinue();
      return;
    }

    setBusy(true);
    setError(null);
    let currentLocations = locations;
    let nextRows = [...rows];
    try {
      for (const row of toCreate) {
        const { created, locations: next } = await createLocation(
          {
            name: row.name.trim(),
            placeId: row.selected!.placeId,
            sessionToken: row.sessionToken ?? undefined,
          },
          currentLocations,
        );
        currentLocations = next;
        nextRows = patchRowByKey(nextRows, row.key, { createdId: created.id });
        // Persist the createdId after each success. If a later row throws, the
        // rows already created stay marked so a retry doesn't duplicate them.
        onRowsChange(nextRows);
      }
      warmTravelTimes(currentLocations);
      onContinue();
    } catch (err) {
      setError(describeApiError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <StepFrame
      stepIndex={stepIndex}
      totalSteps={totalSteps}
      title="Add your locations"
      subtitle="Where you spend your time. We weave travel time between them — skip this and add locations later if you like."
      onSkip={onSkip}
      footer={
        <StepFooter
          onBack={onBack}
          onContinue={handleContinue}
          backDisabled={busy}
          continueDisabled={busy || continueDisabled}
          continueLabel={busy ? "Adding…" : "Continue"}
        />
      }
    >
      <FieldStack size="lg" label="How do you usually get around?">
        <ResponsiveSegmentedControl
          options={TRANSPORT_MODE_OPTIONS}
          value={transportMode}
          onChange={changeTransportMode}
          ariaLabel="Travel mode"
        />
        <span className={fieldHelp}>
          The default travel mode for estimating time between locations.
        </span>
      </FieldStack>

      <LocationRows rows={rows} onChange={onRowsChange} />

      {(error ?? transportStatus?.text) && (
        <span className={errorText}>{error ?? transportStatus?.text}</span>
      )}
    </StepFrame>
  );
}
