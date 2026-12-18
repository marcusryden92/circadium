"use client";

import { RefreshCw, Trash2 } from "lucide-react";
import type { ExternalCalendarSource } from "@/types/prisma";
import { Button, SegmentedControl, Switch } from "@/components/ui";
import { PopoverColorPicker } from "@/components/events/popover/PopoverColorPicker";
import { PopoverLocationPicker } from "@/components/events/popover/PopoverLocationPicker";
import { NEUTRAL_FALLBACK_COLOR } from "@/lib/theme/categoryColor";
import type { ExternalSourcePatch } from "../../_hooks/useExternalSourceActions";
import {
  sourceMetaLine,
  sourceSubtitle,
} from "../../_utils/integrationsDisplay";
import {
  sourceRow,
  sourceHead,
  sourceName,
  sourceUrl,
  sourceMeta,
  sourceError,
  sourceControls,
  controlSpacer,
  enabledLabel,
  disabledNote,
  removeBtnDanger,
} from "../../IntegrationsSection.css";

type ModeKey = "BUSY" | "VISUAL";

const MODE_OPTIONS: { key: ModeKey; label: string }[] = [
  { key: "BUSY", label: "Blocks time" },
  { key: "VISUAL", label: "Overlay only" },
];

type SourceRowProps = {
  source: ExternalCalendarSource;
  eventCount: number;
  pending: boolean;
  onPatch: (
    source: ExternalCalendarSource,
    patch: ExternalSourcePatch,
    regen: boolean,
  ) => Promise<void>;
  onRefresh: (source: ExternalCalendarSource) => Promise<void>;
  onRemove: (source: ExternalCalendarSource) => void;
};

export function SourceRow({
  source,
  eventCount,
  pending,
  onPatch,
  onRefresh,
  onRemove,
}: SourceRowProps) {
  return (
    <div
      className={`${sourceRow}${source.enabled ? "" : ` ${disabledNote}`}`}
    >
      <div className={sourceHead}>
        <span className={sourceName}>{source.name}</span>
        <span className={sourceUrl}>{sourceSubtitle(source)}</span>
      </div>
      <div className={sourceControls}>
        <SegmentedControl
          options={MODE_OPTIONS}
          value={source.mode}
          onChange={(key) => void onPatch(source, { mode: key }, true)}
        />
        <PopoverColorPicker
          currentColor={source.color ?? NEUTRAL_FALLBACK_COLOR}
          onChange={(color) => void onPatch(source, { color }, false)}
        />
        <PopoverLocationPicker
          value={source.locationId ?? null}
          onChange={(locationId) =>
            void onPatch(source, { locationId }, true)
          }
        />
        <span className={controlSpacer} />
        <span className={enabledLabel}>
          Enabled
          <Switch
            checked={source.enabled}
            onCheckedChange={(checked) =>
              void onPatch(source, { enabled: checked }, true)
            }
            aria-label={`Enable ${source.name}`}
          />
        </span>
        <Button
          variant="glass"
          size="sm"
          onClick={() => void onRefresh(source)}
          disabled={pending}
        >
          <RefreshCw size={12} strokeWidth={2.2} />
          {pending ? "Refreshing…" : "Refresh"}
        </Button>
        <Button
          variant="glass"
          size="sm"
          className={removeBtnDanger}
          onClick={() => onRemove(source)}
        >
          <Trash2 size={12} strokeWidth={2.2} />
          Remove
        </Button>
      </div>
      {source.lastError ? (
        <span className={sourceError}>
          Last refresh failed: {source.lastError}
        </span>
      ) : (
        <span className={sourceMeta}>{sourceMetaLine(source, eventCount)}</span>
      )}
    </div>
  );
}
