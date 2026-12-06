"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { AiMode } from "@/types/prisma";
import { updateAiMode, updateAiModel } from "@/lib/api/profile";
import { resolveAiModel, type AiModelId } from "@circadium/shared/draft/assistantEngine/aiModels";

// Access state is the server-known mode (User.aiMode):
//
//   ready — the assistant is turned on (MANAGED)
//   off   — the user opted out (or never decided; null gates the same)
export type AiAccessStatus = "ready" | "off";

type AiAccessContextValue = {
  mode: AiMode | null;
  status: AiAccessStatus;
  // The chosen assistant model, always resolved to a valid id (the stored
  // value falls back to the default). Editable from Settings and the chat.
  model: AiModelId;
  setMode: (mode: AiMode) => Promise<void>;
  setModel: (model: AiModelId) => Promise<void>;
};

const AiAccessContext = createContext<AiAccessContextValue | null>(null);

export function AiAccessProvider({
  initialMode,
  initialModel,
  children,
}: {
  initialMode: AiMode | null;
  initialModel: string | null;
  children: ReactNode;
}) {
  const [mode, setModeState] = useState<AiMode | null>(initialMode);
  const [model, setModelState] = useState<AiModelId>(
    resolveAiModel(initialModel),
  );

  const setMode = useCallback(async (next: AiMode) => {
    // The action reports failures as {error}, not a throw — surface them as a
    // throw so callers' catch paths work and local state never lies.
    const result = await updateAiMode(next);
    if (result?.error) throw new Error(result.error);
    setModeState(next);
  }, []);

  const setModel = useCallback(
    async (next: AiModelId) => {
      // Optimistic: flip local state first so both pickers reflect the choice
      // immediately, then persist. On failure, revert.
      const previous = model;
      setModelState(next);
      const result = await updateAiModel(next);
      if (result?.error) {
        setModelState(previous);
        throw new Error(result.error);
      }
    },
    [model],
  );

  const status: AiAccessStatus = mode === AiMode.MANAGED ? "ready" : "off";

  const value = useMemo(
    () => ({ mode, status, model, setMode, setModel }),
    [mode, status, model, setMode, setModel],
  );

  return (
    <AiAccessContext.Provider value={value}>{children}</AiAccessContext.Provider>
  );
}

export function useAiAccess(): AiAccessContextValue {
  const ctx = useContext(AiAccessContext);
  if (!ctx) {
    return {
      mode: null,
      status: "off",
      model: resolveAiModel(null),
      setMode: () => Promise.resolve(),
      setModel: () => Promise.resolve(),
    };
  }
  return ctx;
}
