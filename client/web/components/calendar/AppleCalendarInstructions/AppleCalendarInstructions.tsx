import {
  root,
  warning,
  group,
  groupTitle,
  steps,
  note,
  helpLink,
} from "./AppleCalendarInstructions.css";

export const APPLE_CALENDAR_HELP_URL =
  "https://support.apple.com/guide/icloud/share-a-calendar-mm6b1a9479/icloud";

// Apple offers no calendar sign-in for the web, so the only way in is the
// public link of one iCloud calendar. The privacy line comes first because
// turning on Public Calendar is the step that exposes the calendar. Shared by
// onboarding and Settings so the two cannot drift.
export function AppleCalendarInstructions() {
  return (
    <div className={root}>
      <p className={warning}>
        An Apple calendar can only be imported through its public link. Turning
        that on makes the calendar viewable by anyone who has the link, so only
        do this for a calendar you are comfortable sharing that way.
      </p>

      <div className={group}>
        <p className={groupTitle}>iPhone or iPad</p>
        <ol className={steps}>
          <li>Open Calendar and tap <strong>Calendars</strong>.</li>
          <li>Tap the <strong>Info</strong> button next to the iCloud calendar.</li>
          <li>Turn on <strong>Public Calendar</strong>.</li>
          <li>Tap <strong>Share Link</strong> and copy it.</li>
        </ol>
      </div>

      <div className={group}>
        <p className={groupTitle}>Mac</p>
        <ol className={steps}>
          <li>Open Calendar and hold the pointer over the calendar&apos;s name in the list.</li>
          <li>Click the <strong>Share Calendar</strong> button.</li>
          <li>Select <strong>Public Calendar</strong>, then copy the link shown.</li>
        </ol>
      </div>

      <div className={group}>
        <p className={groupTitle}>iCloud.com (computer or tablet)</p>
        <ol className={steps}>
          <li>Go to icloud.com/calendar.</li>
          <li>Select the <strong>Calendar Information</strong> button next to the calendar&apos;s name.</li>
          <li>Turn on <strong>Public Calendar</strong>, then select <strong>Copy</strong>.</li>
        </ol>
      </div>

      <p className={note}>
        Paste the copied link into the link field. One link imports one
        calendar. If the calendars in your Apple Calendar belong to a Google or
        Outlook account, connecting that account is the better route.{" "}
        <a
          className={helpLink}
          href={APPLE_CALENDAR_HELP_URL}
          target="_blank"
          rel="noopener noreferrer"
        >
          Apple&apos;s help page
        </a>
      </p>
    </div>
  );
}
