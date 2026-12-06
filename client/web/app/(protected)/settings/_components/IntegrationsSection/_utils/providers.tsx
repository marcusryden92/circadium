import type { ReactNode } from "react";
import {
  getGoogleCalendarStatus,
  listGoogleCalendars,
  addGoogleCalendarSource,
  disconnectGoogleCalendar,
  getMicrosoftCalendarStatus,
  listMicrosoftCalendars,
  addMicrosoftCalendarSource,
  disconnectMicrosoftCalendar,
  type GoogleCalendarListEntry,
  type MicrosoftCalendarListEntry,
} from "@/lib/api/externalCalendars";
import {
  ExternalCalendarKind,
  type ExternalCalendarSource,
  type ExternalEvent,
} from "@/types/prisma";
import {
  googleCalendarRoleLabel,
  type OAuthNoticeCopy,
} from "./integrationsDisplay";

// One picker row, whichever provider listed it.
export type CalendarPickerEntry = {
  id: string;
  name: string;
  color: string | null;
  roleLabel: string;
};

// The parts of a provider the account row and the disconnect dialog read.
export type ProviderCopy = {
  accountLabel: string;
  connectedHint: string;
  disconnectedHint: string;
  addLabel: string;
  connectLabel: string;
  connectPath: string;
  disconnectTitle: string;
  disconnectBody: (sourceCount: number) => ReactNode;
};

type Failure = { success: false; error: string };

export type ProviderConfig<
  Entry,
  Disconnected extends { removedSourceIds: string[] },
> = ProviderCopy & {
  kind: ExternalCalendarKind;
  oauthNotices: OAuthNoticeCopy;
  getStatus: () => Promise<{ connected: boolean; email: string | null }>;
  listCalendars: () => Promise<
    { success: true; calendars: Entry[] } | Failure
  >;
  toPickerEntry: (calendar: Entry) => CalendarPickerEntry;
  addSource: (input: {
    calendarId: string;
    name?: string;
    color?: string | null;
  }) => Promise<
    | { success: true; source: ExternalCalendarSource; events: ExternalEvent[] }
    | Failure
  >;
  disconnect: () => Promise<({ success: true } & Disconnected) | Failure>;
  disconnectedNotice: (result: Disconnected) => string;
};

export const GOOGLE_PROVIDER: ProviderConfig<
  GoogleCalendarListEntry,
  { removedSourceIds: string[]; revoked: boolean }
> = {
  kind: ExternalCalendarKind.GOOGLE,
  accountLabel: "Google account",
  connectedHint:
    "Import calendars this account can see — coworkers, rooms, secondary calendars.",
  disconnectedHint:
    "Connect to import calendars shared with you (coworkers, rooms) without hunting for feed URLs.",
  addLabel: "Add from Google",
  connectLabel: "Connect Google",
  connectPath: "/integrations/google/connect",
  oauthNotices: {
    param: "google",
    connected: "Google account connected.",
    failed: "Google connection failed — try again.",
  },
  getStatus: getGoogleCalendarStatus,
  listCalendars: listGoogleCalendars,
  toPickerEntry: (calendar) => ({
    id: calendar.id,
    name: calendar.summary,
    color: calendar.backgroundColor,
    roleLabel: googleCalendarRoleLabel(calendar),
  }),
  addSource: addGoogleCalendarSource,
  disconnect: disconnectGoogleCalendar,
  disconnectedNotice: (result) =>
    result.revoked
      ? "Google account disconnected."
      : "Disconnected here, but Google couldn't confirm the access was revoked. To be safe, remove Circadium under your Google account's Security → Third-party access.",
  disconnectTitle: "Disconnect Google account?",
  disconnectBody: (sourceCount) => (
    <>
      Circadium&apos;s access to your Google Calendar is revoked and every
      calendar imported through this account
      {sourceCount > 0 ? ` (${sourceCount})` : ""}, along with
      their events, is removed from your calendar. Your Google Calendar
      itself is untouched, and you can reconnect at any time.
    </>
  ),
};

export const MICROSOFT_PROVIDER: ProviderConfig<
  MicrosoftCalendarListEntry,
  { removedSourceIds: string[] }
> = {
  kind: ExternalCalendarKind.MICROSOFT,
  accountLabel: "Microsoft account",
  connectedHint: "Import Outlook calendars this account can see.",
  disconnectedHint:
    "Connect to import your Outlook calendars without hunting for feed URLs.",
  addLabel: "Add from Microsoft",
  connectLabel: "Connect Microsoft",
  connectPath: "/integrations/microsoft/connect",
  oauthNotices: {
    param: "microsoft",
    connected: "Microsoft account connected.",
    failed: "Microsoft connection failed — try again.",
  },
  getStatus: getMicrosoftCalendarStatus,
  listCalendars: listMicrosoftCalendars,
  toPickerEntry: (calendar) => ({
    id: calendar.id,
    name: calendar.name,
    color: calendar.hexColor,
    roleLabel: calendar.isDefault ? "primary" : "",
  }),
  addSource: addMicrosoftCalendarSource,
  disconnect: disconnectMicrosoftCalendar,
  disconnectedNotice: () =>
    "Microsoft account disconnected. Microsoft doesn't let apps revoke their own access, so to fully revoke it, remove Circadium under your Microsoft account's privacy settings (App access).",
  disconnectTitle: "Disconnect Microsoft account?",
  disconnectBody: (sourceCount) => (
    <>
      Circadium&apos;s saved access to your Microsoft account is deleted
      and every calendar imported through it
      {sourceCount > 0 ? ` (${sourceCount})` : ""},
      along with their events, is removed from your calendar. Your
      Outlook calendar itself is untouched, and you can reconnect at any
      time. Microsoft doesn&apos;t let apps revoke their own access — to
      fully revoke it, also remove Circadium under your Microsoft
      account&apos;s privacy settings.
    </>
  ),
};
