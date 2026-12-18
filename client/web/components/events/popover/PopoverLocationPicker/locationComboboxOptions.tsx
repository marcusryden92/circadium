import { MapPin } from "lucide-react";
import { Caption, type ComboboxOption } from "@/components/ui";
import { optionLabel } from "./PopoverLocationPicker.css";

// The location dropdown rows: a captioned "none" entry (null) first, then each
// location with a pin.
export function locationComboboxOptions(
  locations: readonly { id: string; name: string }[],
  { noneLabel = "Anywhere" }: { noneLabel?: string } = {},
): ComboboxOption<string | null>[] {
  return [
    { value: null, label: <Caption>{noneLabel}</Caption> },
    ...locations.map((l) => ({
      value: l.id,
      label: (
        <span className={optionLabel}>
          <MapPin size={12} strokeWidth={2} />
          <span>{l.name}</span>
        </span>
      ),
    })),
  ];
}
