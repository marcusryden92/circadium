"use client";

import { useCallback, useState } from "react";
import { SegmentedControl, StatusLine, useAiAccess } from "@/components/ui";
import { AiMode } from "@/types/prisma";
import { AI_MODELS, type AiModelId } from "@circadium/shared/draft/assistantEngine/aiModels";
import { useServerAction } from "@/hooks/useServerAction";
import { card, cardTitle, fieldNote, footerRow } from "../../page.css";

type ModeChoice = "on" | "off";

export function AISection() {
  const { mode, model, setMode, setModel } = useAiAccess();

  const saveMode = useCallback(
    async (target: AiMode) => {
      await setMode(target);
      return target === AiMode.MANAGED
        ? "Assistant turned on."
        : "Assistant turned off.";
    },
    [setMode],
  );
  const modeAction = useServerAction(saveMode);

  const [modelBusy, setModelBusy] = useState(false);

  const modeChoice: ModeChoice = mode === AiMode.MANAGED ? "on" : "off";

  const handleModeChange = async (next: ModeChoice) => {
    if (modeAction.isPending) return;
    const target = next === "on" ? AiMode.MANAGED : AiMode.OFF;
    if (target === mode) return;
    modeAction.clear();
    // setMode rethrows the API's failure as a plain Error, which carries
    // nothing describeApiError could word better than this.
    if (!(await modeAction.runReporting(target))) {
      modeAction.setError("Couldn't update — try again.");
    }
  };

  const handleModelChange = async (next: AiModelId) => {
    if (modelBusy || next === model) return;
    setModelBusy(true);
    try {
      await setModel(next);
    } catch {
      // setModel reverts local state on failure; nothing else to do here.
    }
    setModelBusy(false);
  };

  const selectedModel = AI_MODELS.find((m) => m.id === model);

  return (
    <>
      <div className={card}>
        <span className={cardTitle}>Assistant access</span>
        <SegmentedControl<ModeChoice>
          options={[
            { key: "on", label: "On" },
            { key: "off", label: "Off" },
          ]}
          value={modeChoice}
          onChange={(next) => void handleModeChange(next)}
        />
        <span className={fieldNote}>
          Your requests are sent through Circadium to Anthropic. A daily usage
          limit applies.
        </span>
        <div className={footerRow}>
          <StatusLine status={modeAction.status} />
        </div>
      </div>

      {mode === AiMode.MANAGED && (
        <div className={card}>
          <span className={cardTitle}>Default model</span>
          <SegmentedControl<AiModelId>
            options={AI_MODELS.map((m) => ({ key: m.id, label: m.label }))}
            value={model}
            onChange={(next) => void handleModelChange(next)}
          />
          <span className={fieldNote}>
            {selectedModel?.blurb} You can also switch models from the model menu
            inside the assistant.
          </span>
        </div>
      )}
    </>
  );
}
