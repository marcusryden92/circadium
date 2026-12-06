"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarPlus } from "lucide-react";
import { Button, Input } from "@/components/ui";
import { AppleCalendarInstructions } from "@/components/calendar/AppleCalendarInstructions";
import { useExternalSources } from "@/hooks/useCalendarData";
import { apiUrl } from "@/lib/session/config";
import { CalendarPickerList } from "@/app/(protected)/settings/_components/IntegrationsSection/_components/CalendarPickerList";
import {
  useProviderConnection,
  type ProviderConnection,
} from "@/app/(protected)/settings/_components/IntegrationsSection/_hooks/useProviderConnection";
import {
  GOOGLE_PROVIDER,
  MICROSOFT_PROVIDER,
  type ProviderCopy,
} from "@/app/(protected)/settings/_components/IntegrationsSection/_utils/providers";
import { StepFooter } from "../_components/StepFooter";
import { StepFrame } from "../_components/StepFrame";
import { useCalendarSources } from "../_hooks/useCalendarSources";
import {
  entriesForSurface,
  looksLikeCalendarLink,
  onboardingConnectPath,
  primaryAction,
  readProviderReturn,
  type CalendarImportEntry,
} from "../_lib/calendarImportEntries";
import {
  optionList,
  optionRow,
  optionText,
  optionLabel,
  optionNote,
  optionPanel,
  optionError,
  linkRow,
  addedList,
  addedRow,
  addedName,
  input,
} from "../onboarding.css";

type CalendarsStepProps = {
  stepIndex: number;
  totalSteps: number;
  onBack: () => void;
  onContinue: () => void;
  // Called right before the browser leaves for a provider, so the stored
  // progress names this step and the return lands back here.
  onBeforeConnect: () => void;
};

const OAUTH_PROVIDERS = {
  google: GOOGLE_PROVIDER,
  microsoft: MICROSOFT_PROVIDER,
} as const;

export function CalendarsStep({
  stepIndex,
  totalSteps,
  onBack,
  onContinue,
  onBeforeConnect,
}: CalendarsStepProps) {
  const sources = useExternalSources();
  const google = useProviderConnection(GOOGLE_PROVIDER);
  const microsoft = useProviderConnection(MICROSOFT_PROVIDER);
  const { adding, addLink, remove } = useCalendarSources();
  const [openLinkId, setOpenLinkId] = useState<string | null>(null);
  const [failedProviders, setFailedProviders] = useState<string[]>([]);

  const connections = { google, microsoft };

  // The OAuth callback lands on the dashboard with ?google=… or
  // ?microsoft=…; this step reads it once and cleans the URL.
  const returnHandled = useRef(false);
  const { openPicker: openGooglePicker } = google;
  const { openPicker: openMicrosoftPicker } = microsoft;
  useEffect(() => {
    if (returnHandled.current) return;
    returnHandled.current = true;
    const params = new URLSearchParams(window.location.search);
    const googleReturn = readProviderReturn(
      params,
      GOOGLE_PROVIDER.oauthNotices.param,
    );
    const microsoftReturn = readProviderReturn(
      params,
      MICROSOFT_PROVIDER.oauthNotices.param,
    );
    if (!googleReturn && !microsoftReturn) return;
    window.history.replaceState(null, "", window.location.pathname);
    const failed: string[] = [];
    if (googleReturn === "connected") void openGooglePicker();
    else if (googleReturn === "error") failed.push("google");
    if (microsoftReturn === "connected") void openMicrosoftPicker();
    else if (microsoftReturn === "error") failed.push("microsoft");
    if (failed.length > 0) setFailedProviders(failed);
  }, [openGooglePicker, openMicrosoftPicker]);

  const connect = (provider: ProviderCopy) => {
    onBeforeConnect();
    // The API origin, not a Next route: the connect endpoint answers with a
    // redirect to the provider, which needs a full navigation.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = `${apiUrl()}${onboardingConnectPath(provider.connectPath)}`;
  };

  const busy =
    adding ||
    google.addingCalendarId !== null ||
    microsoft.addingCalendarId !== null;
  const action = primaryAction(sources.length);

  return (
    <StepFrame
      stepIndex={stepIndex}
      totalSteps={totalSteps}
      title="Anything already in a calendar?"
      subtitle="Your plan will work around what is already booked."
      footer={
        <StepFooter
          onBack={onBack}
          onContinue={onContinue}
          continueDisabled={busy}
          continueLabel={action === "skip" ? "Skip" : "Continue"}
          continueQuiet={action === "skip"}
        />
      }
    >
      <div className={optionList}>
        {entriesForSurface("web").map((entry) =>
          entry.behavior.kind === "oauth" ? (
            <OAuthOption
              key={entry.id}
              entry={entry}
              provider={OAUTH_PROVIDERS[entry.behavior.provider]}
              connection={connections[entry.behavior.provider]}
              failed={failedProviders.includes(entry.behavior.provider)}
              onConnect={connect}
            />
          ) : (
            <LinkOption
              key={entry.id}
              entry={entry}
              open={openLinkId === entry.id}
              onToggle={() =>
                setOpenLinkId(openLinkId === entry.id ? null : entry.id)
              }
              addLink={addLink}
              adding={adding}
            />
          ),
        )}
      </div>

      {sources.length > 0 && (
        <div className={addedList}>
          {sources.map((source) => (
            <div key={source.id} className={addedRow}>
              <span className={addedName}>{source.name}</span>
              <Button
                variant="glass"
                size="sm"
                onClick={() => void remove(source)}
              >
                Remove
              </Button>
            </div>
          ))}
        </div>
      )}
    </StepFrame>
  );
}

function OAuthOption({
  entry,
  provider,
  connection,
  failed,
  onConnect,
}: {
  entry: CalendarImportEntry;
  provider: ProviderCopy;
  connection: ProviderConnection;
  failed: boolean;
  onConnect: (provider: ProviderCopy) => void;
}) {
  const { status, pickerOpen } = connection;
  const connected = status?.connected === true;
  return (
    <div>
      <div className={optionRow}>
        <div className={optionText}>
          <span className={optionLabel}>{entry.label}</span>
          {connected && (
            <span className={optionNote}>
              Connected{status?.email ? ` · ${status.email}` : ""}
            </span>
          )}
        </div>
        {connected ? (
          <Button
            variant="glass"
            size="sm"
            onClick={() =>
              pickerOpen
                ? connection.setPickerOpen(false)
                : void connection.openPicker()
            }
          >
            <CalendarPlus size={12} strokeWidth={2.2} />
            {pickerOpen ? "Hide calendars" : "Choose calendars"}
          </Button>
        ) : (
          <Button
            variant="glass"
            size="sm"
            disabled={status === null}
            onClick={() => onConnect(provider)}
          >
            {provider.connectLabel}
          </Button>
        )}
      </div>
      {failed && !connected && (
        <div className={optionPanel}>
          <span className={optionError}>
            {entry.label} could not be connected. Try again.
          </span>
        </div>
      )}
      {connected && pickerOpen && (
        <div className={optionPanel}>
          <CalendarPickerList connection={connection} />
        </div>
      )}
    </div>
  );
}

function LinkOption({
  entry,
  open,
  onToggle,
  addLink,
  adding,
}: {
  entry: CalendarImportEntry;
  open: boolean;
  onToggle: () => void;
  addLink: ReturnType<typeof useCalendarSources>["addLink"];
  adding: boolean;
}) {
  const [url, setUrl] = useState("");
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(
    null,
  );
  if (entry.behavior.kind !== "link") return null;
  const { hint, instructions } = entry.behavior;

  const submit = async () => {
    if (!looksLikeCalendarLink(url) || adding) return;
    setMessage(null);
    const result = await addLink(url);
    if (result.ok) {
      setUrl("");
      setMessage({ error: false, text: `Added ${result.name}.` });
    } else {
      setMessage({ error: true, text: result.error });
    }
  };

  return (
    <div>
      <div className={optionRow}>
        <div className={optionText}>
          <span className={optionLabel}>{entry.label}</span>
          {!open && <span className={optionNote}>{hint}</span>}
        </div>
        <Button variant="glass" size="sm" onClick={onToggle}>
          {open ? "Close" : "Add a link"}
        </Button>
      </div>
      {open && (
        <div className={optionPanel}>
          {instructions === "apple" && <AppleCalendarInstructions />}
          {instructions === null && (
            <span className={optionNote}>{hint}</span>
          )}
          <div className={linkRow}>
            <Input
              className={input}
              placeholder="https:// or webcal:// link"
              value={url}
              autoComplete="off"
              aria-label={`${entry.label} calendar link`}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void submit();
                }
              }}
            />
            <Button
              variant="glass"
              size="sm"
              onClick={() => void submit()}
              disabled={adding || !looksLikeCalendarLink(url)}
            >
              {adding ? "Adding…" : "Add"}
            </Button>
          </div>
          {message && (
            <span className={message.error ? optionError : optionNote}>
              {message.text}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
