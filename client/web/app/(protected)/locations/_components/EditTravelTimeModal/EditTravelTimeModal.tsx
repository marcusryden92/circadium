"use client";

import { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import { Button, Input } from "@/components/ui";
import type { TransportMode } from "@/types/prisma";
import type {
  SerializedLocation,
  SerializedTravelTime,
} from "@circadium/shared/state/slices/schedulingSettingsSlice";
import {
  hasCustomOverride,
  isTimeVarying,
  type TravelPeriod,
} from "@circadium/shared/domain/travelTime";
import { TRAVEL_PERIODS } from "../../_constants";
import {
  draftsFromTravelTime,
  googleMinutes,
  hasCustomMinutes,
  overridesFromDrafts,
  parseMinutes,
  type PeriodDrafts,
  type TravelTimeOverrides,
} from "./_utils/travelTimeDrafts";
import {
  overlay,
  modal,
  header,
  title,
  subtitle,
  periodList,
  periodRow,
  periodName,
  periodInput,
  googleHint,
  revertBtn,
  footer,
  footerSpacer,
} from "./EditTravelTimeModal.css";

interface EditTravelTimeModalProps {
  open: boolean;
  travelTime: SerializedTravelTime | null;
  fromLocation: Pick<SerializedLocation, "id" | "name"> | null;
  toLocation: Pick<SerializedLocation, "id" | "name"> | null;
  transportMode: TransportMode;
  onClose: () => void;
  onSave: (
    travelTimeId: string,
    next: TravelTimeOverrides,
  ) => void | Promise<void>;
}

export function EditTravelTimeModal({
  open,
  travelTime,
  fromLocation,
  toLocation,
  transportMode,
  onClose,
  onSave,
}: EditTravelTimeModalProps) {
  // Drafts mirror the current effective values for each period. They reset
  // whenever the modal is opened on a fresh travel-time entry.
  const [drafts, setDrafts] = useState<PeriodDrafts>({
    rush: "",
    regular: "",
    night: "",
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !travelTime) return;
    setDrafts(draftsFromTravelTime(travelTime));
  }, [open, travelTime]);

  if (!travelTime) return null;

  const timeVarying = isTimeVarying(transportMode);

  const setDraft = (period: TravelPeriod, value: string) =>
    setDrafts((prev) => ({ ...prev, [period]: value }));

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(
        travelTime.id,
        overridesFromDrafts(travelTime, drafts, timeVarying),
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const periodConfig: {
    key: TravelPeriod;
    label: string;
    hasCustom: boolean;
  }[] = timeVarying
    ? TRAVEL_PERIODS.map(({ key, label }) => ({
        key,
        label,
        hasCustom: hasCustomMinutes(travelTime, key),
      }))
    : [
        {
          key: "regular",
          label: "Minutes",
          hasCustom: hasCustomOverride(travelTime),
        },
      ];

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className={overlay} />
        <Dialog.Content className={modal} aria-describedby={undefined}>
          <div className={header}>
            <Dialog.Title className={title}>
              {fromLocation?.name ?? "From"} → {toLocation?.name ?? "To"}
            </Dialog.Title>
            <span className={subtitle}>
              {timeVarying
                ? "Travel time in minutes. Override any period; clear to revert to Google's value."
                : "Travel time in minutes. This mode doesn't vary by time of day."}
            </span>
          </div>

          <div className={periodList}>
            {periodConfig.map((p) => {
              const draft = drafts[p.key];
              const googleValue = googleMinutes(travelTime, p.key);
              const draftNum = parseMinutes(draft);
              const willOverride =
                draftNum !== null && draftNum !== googleValue;
              const canRevert = willOverride || p.hasCustom;
              return (
                <div key={p.key} className={periodRow}>
                  <span className={periodName}>{p.label}</span>
                  <Input
                    className={periodInput}
                    type="number"
                    min={0}
                    max={999}
                    value={draft}
                    onChange={(e) => setDraft(p.key, e.target.value)}
                  />
                  <span className={googleHint}>
                    Google: {googleValue} min
                  </span>
                  <button
                    type="button"
                    className={revertBtn}
                    onClick={() => setDraft(p.key, String(googleValue))}
                    disabled={!canRevert}
                    aria-label={`Revert ${p.label.toLowerCase()} to Google value`}
                    title="Revert to Google value"
                  >
                    <RotateCcw size={12} strokeWidth={2.2} />
                  </button>
                </div>
              );
            })}
          </div>

          <div className={footer}>
            <span className={footerSpacer} />
            <Button variant="glass" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant="glassInk"
              size="sm"
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? "Saving…" : "Save"}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
