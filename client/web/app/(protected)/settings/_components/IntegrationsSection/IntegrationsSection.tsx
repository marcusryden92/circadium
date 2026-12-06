"use client";

import { useEffect, useMemo } from "react";
import { CalendarPlus } from "lucide-react";
import { useExternalSources, useExternalEvents } from "@/hooks/useCalendarData";
import { Button, ConfirmModal, Input, StatusLine } from "@/components/ui";
import { AppleCalendarInstructions } from "@/components/calendar/AppleCalendarInstructions";
import { card, cardTitle, fieldNote, footerRow } from "../../page.css";
import { CalendarPickerList } from "./_components/CalendarPickerList";
import { ProviderAccountRow } from "./_components/ProviderAccountRow";
import { ProviderDisconnectModal } from "./_components/ProviderDisconnectModal";
import { SourceRow } from "./_components/SourceRow";
import { useExternalSourceActions } from "./_hooks/useExternalSourceActions";
import { useProviderConnection } from "./_hooks/useProviderConnection";
import {
  countBySourceId,
  readOAuthNotice,
} from "./_utils/integrationsDisplay";
import { GOOGLE_PROVIDER, MICROSOFT_PROVIDER } from "./_utils/providers";
import {
  addForm,
  addRow,
  urlInputWrap,
  nameInputWrap,
  sourceList,
  emptyNote,
  appleDisclosure,
  appleSummary,
} from "./IntegrationsSection.css";

export function IntegrationsSection() {
  const externalSources = useExternalSources();
  const externalEvents = useExternalEvents();

  const google = useProviderConnection(GOOGLE_PROVIDER);
  const microsoft = useProviderConnection(MICROSOFT_PROVIDER);
  const { setNotice: setGoogleNotice } = google;
  const { setNotice: setMicrosoftNotice } = microsoft;

  // The OAuth callbacks land back here with ?google=connected|error or
  // ?microsoft=connected|error. One effect handles both: the URL cleanup is
  // synchronous, so a second param-reading effect would see an empty search.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const googleNotice = readOAuthNotice(params, GOOGLE_PROVIDER.oauthNotices);
    const microsoftNotice = readOAuthNotice(
      params,
      MICROSOFT_PROVIDER.oauthNotices,
    );
    if (!googleNotice && !microsoftNotice) return;
    if (googleNotice) setGoogleNotice(googleNotice);
    if (microsoftNotice) setMicrosoftNotice(microsoftNotice);
    window.history.replaceState(null, "", window.location.pathname);
  }, [setGoogleNotice, setMicrosoftNotice]);

  const {
    url,
    setUrl,
    name,
    setName,
    addAction,
    confirmRemove,
    setConfirmRemove,
    busySourceId,
    handleAdd,
    handleRefresh,
    handlePatch,
    handleRemove,
  } = useExternalSourceActions();

  const eventCountBySource = useMemo(
    () => countBySourceId(externalEvents),
    [externalEvents],
  );

  return (
    <>
      <div className={card}>
        <span className={cardTitle}>Connected calendars</span>
        <span className={fieldNote}>
          Subscribe to a calendar feed by URL (ICS). Google Calendar, Outlook,
          and Apple Calendar all provide a private &ldquo;secret address&rdquo;
          you can paste here. Imported events show on your calendar and, by
          default, block the scheduler from placing work over them. Give a
          calendar a location and the scheduler adds travel time around its
          events (override individual events from their popover).
        </span>

        <div className={addForm}>
          <div className={addRow}>
            <span className={urlInputWrap}>
              <Input
                placeholder="https://calendar.google.com/calendar/ical/…/basic.ics"
                value={url}
                autoComplete="off"
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void handleAdd();
                }}
              />
            </span>
            <span className={nameInputWrap}>
              <Input
                placeholder="Name (optional)"
                value={name}
                maxLength={50}
                autoComplete="off"
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void handleAdd();
                }}
              />
            </span>
            <Button
              variant="glass"
              size="sm"
              onClick={() => void handleAdd()}
              disabled={addAction.isPending || !url.trim()}
            >
              <CalendarPlus size={12} strokeWidth={2.2} />
              {addAction.isPending ? "Connecting…" : "Connect"}
            </Button>
          </div>
          <div className={footerRow}>
            <StatusLine status={addAction.status} />
          </div>
          <details className={appleDisclosure}>
            <summary className={appleSummary}>From Apple Calendar</summary>
            <AppleCalendarInstructions />
          </details>
        </div>

        <ProviderAccountRow provider={GOOGLE_PROVIDER} connection={google} />
        {google.pickerOpen && <CalendarPickerList connection={google} />}

        <ProviderAccountRow
          provider={MICROSOFT_PROVIDER}
          connection={microsoft}
        />
        {microsoft.pickerOpen && <CalendarPickerList connection={microsoft} />}

        {externalSources.length === 0 ? (
          <span className={emptyNote}>No calendars connected yet.</span>
        ) : (
          <div className={sourceList}>
            {externalSources.map((source) => (
              <SourceRow
                key={source.id}
                source={source}
                eventCount={eventCountBySource.get(source.id) ?? 0}
                pending={busySourceId === source.id}
                onPatch={handlePatch}
                onRefresh={handleRefresh}
                onRemove={setConfirmRemove}
              />
            ))}
          </div>
        )}
      </div>

      <div className={card}>
        <span className={cardTitle}>Provider sync</span>
        <span className={fieldNote}>
          Google and Microsoft calendars added through a connected account
          refresh via their provider APIs; ICS feeds re-fetch their URL. All
          refresh automatically each time the app loads, or manually with
          Refresh — here or from an imported event&apos;s popover. Two-way sync
          is on the roadmap.
        </span>
      </div>

      <ConfirmModal
        open={confirmRemove !== null}
        title={`Remove "${confirmRemove?.name ?? ""}"?`}
        confirmLabel="Remove"
        body={
          <p style={{ margin: 0 }}>
            The subscription and its imported events are removed from your
            calendar. The source calendar itself is untouched, and you can
            reconnect the URL at any time.
          </p>
        }
        onCancel={() => setConfirmRemove(null)}
        onConfirm={() => void handleRemove()}
      />

      <ProviderDisconnectModal provider={GOOGLE_PROVIDER} connection={google} />
      <ProviderDisconnectModal
        provider={MICROSOFT_PROVIDER}
        connection={microsoft}
      />
    </>
  );
}
