// The item lifecycle's tuning numbers, in one place so the dashboard, the
// library and the purge read the same values.

// Explicit postpones and "not yet" answers on one item before the park bar
// asks whether to move it to the Parking Lot.
export const PARK_PROMPT_POSTPONE_THRESHOLD = 3;

// How far back the Agenda card's uncompleted section reaches, in days.
export const AGENDA_UNCOMPLETED_WINDOW_DAYS = 3;

// The catch-up bar appears once at least this many items older than the
// Agenda window are still unanswered.
export const CATCH_UP_MIN_OLDER_ITEMS = 5;

// How long a trashed item stays restorable before it is deleted for good.
export const TRASH_RETENTION_DAYS = 30;
