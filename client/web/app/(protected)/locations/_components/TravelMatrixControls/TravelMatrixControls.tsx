"use client";

import { RefreshCw } from "lucide-react";
import { Button, ResponsiveSegmentedControl } from "@/components/ui";
import { TRANSPORT_MODE_OPTIONS } from "@/utils/locations/transportModes";
import { hasEnoughLocationsForTravel } from "@/utils/locations/travelRefreshPolicy";
import type { TransportMode } from "@/types/prisma";

interface TravelMatrixControlsProps {
  transportMode: TransportMode;
  onTransportChange: (mode: TransportMode) => void;
  locationCount: number;
  working: boolean;
  onFetchMissing: () => void;
}

// The transport-mode switch and the "Fetch missing" button that sit above the
// travel matrix, on the page header and in the mobile matrix modal alike.
export function TravelMatrixControls({
  transportMode,
  onTransportChange,
  locationCount,
  working,
  onFetchMissing,
}: TravelMatrixControlsProps) {
  return (
    <>
      <ResponsiveSegmentedControl<TransportMode>
        value={transportMode}
        onChange={onTransportChange}
        options={TRANSPORT_MODE_OPTIONS}
        ariaLabel="Travel mode"
      />
      <Button
        variant="glass"
        size="sm"
        onClick={onFetchMissing}
        disabled={working || !hasEnoughLocationsForTravel(locationCount)}
      >
        <RefreshCw size={12} strokeWidth={2.2} />
        Fetch missing
      </Button>
    </>
  );
}
