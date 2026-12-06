import { Bike, Car, Footprints, Train, type LucideIcon } from "lucide-react";
import type { TransportMode } from "@/types/prisma";

export const TRANSPORT_MODES: readonly {
  mode: TransportMode;
  label: string;
  Icon: LucideIcon;
}[] = [
  { mode: "DRIVING", label: "Driving", Icon: Car },
  { mode: "TRANSIT", label: "Transit", Icon: Train },
  { mode: "BICYCLING", label: "Cycling", Icon: Bike },
  { mode: "WALKING", label: "Walking", Icon: Footprints },
];

export function transportModeLabel(mode: TransportMode): string {
  return TRANSPORT_MODES.find((entry) => entry.mode === mode)?.label ?? mode;
}

// The segmented-control form of the table, with the compact icon the Locations
// page and the onboarding step use.
export const TRANSPORT_MODE_OPTIONS = TRANSPORT_MODES.map(
  ({ mode, label, Icon }) => ({
    key: mode,
    label: (
      <>
        <Icon size={11} strokeWidth={2.4} />
        {label}
      </>
    ),
  }),
);
