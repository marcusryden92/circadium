// The OCC sync loop, lifted host-agnostic out of useCalendarServerSync. It owns
// the serialization guard (one sync in flight; a second request queues a
// re-run), the stale/error/transport-failure branches, and transport-level
// retry with backoff. Everything host-specific — where the baseline lives, how
// outcomes are applied to the store — is injected through SyncLoopPorts, and
// the backend call is the injected SyncTransport (on web, the Java API's sync
// endpoint or the server action, chosen by an env flag).

import {
  handleServerTransaction,
  type SyncInputs,
  type SyncTransport,
} from "./compareCalendarData";
import type {
  Planner,
  SimpleEvent,
  EventTemplate,
  Category,
  CategoryEvent,
  TravelEvent,
  EngineMessage,
  Queue,
  PlannerDependency,
  SerializedLocation,
  SerializedTravelTime,
  BootstrapPayload,
} from "../contracts";

// Backoff schedule for transport-level sync failures (request never reached
// the server, or the response was lost). Server-side rejections don't retry.
export const DEFAULT_RETRY_DELAYS_MS = [2_000, 5_000, 15_000];

// Every piece of state the sync is responsible for keeping coherent. Both the
// live client state and the last server-confirmed baseline take this shape.
export interface SyncSnapshot {
  planner: Planner[];
  calendar: SimpleEvent[];
  template: EventTemplate[];
  categories: Category[];
  categoryEvents: CategoryEvent[];
  travelEvents: TravelEvent[];
  engineMessages: EngineMessage[];
  queues: Queue[];
  dependencies: PlannerDependency[];
  locations: SerializedLocation[];
  travelTimes: SerializedTravelTime[];
}

export interface SyncLoopPorts {
  transport: SyncTransport;
  // Latest client state to diff.
  getSnapshot: () => SyncSnapshot;
  // Last server-confirmed baseline (the "previous" refs in the web hook).
  getBaseline: () => SyncSnapshot;
  // OCC token the server gates each sync against.
  getDataVersion: () => number;
  // Hard off-switch (snapshot impersonation): skip syncing entirely.
  isDisabled?: () => boolean;
  // Sync accepted: advance the baseline to the snapshot that was sent and the
  // dataVersion to the server's new value, and flash the save indicator.
  onSuccess: (sent: SyncSnapshot, newDataVersion: number) => void;
  // Sync rejected as stale (another writer moved the version forward): adopt
  // the server's fresh snapshot wholesale.
  onStale: (fresh: BootstrapPayload) => void;
  // Server received the diff and rejected it: snap back to the last confirmed
  // baseline rather than diverging further.
  onError: () => void;
  retryDelaysMs?: number[];
}

export interface SyncLoop {
  runSync: () => Promise<void>;
  dispose: () => void;
}

// The synced groups, declared once. The Record makes the compiler reject a
// SyncSnapshot field that is missing here — a forgotten key would silently
// never be diffed.
const SYNC_KEY_SET: Record<keyof SyncSnapshot, true> = {
  planner: true,
  calendar: true,
  template: true,
  categories: true,
  categoryEvents: true,
  travelEvents: true,
  engineMessages: true,
  queues: true,
  dependencies: true,
  locations: true,
  travelTimes: true,
};

export type SyncKey = keyof SyncSnapshot;
export const SYNC_KEYS = Object.keys(SYNC_KEY_SET) as SyncKey[];

// The user-authored groups. Engine output (calendar, categoryEvents,
// travelEvents, engineMessages) is derived and regenerates, so a difference
// there is never a lost edit.
export const SOURCE_SYNC_KEYS: readonly SyncKey[] = [
  "planner",
  "template",
  "categories",
  "queues",
  "dependencies",
  "locations",
  "travelTimes",
];

const snapshotFromKeys = (valueFor: (key: SyncKey) => unknown): SyncSnapshot =>
  Object.fromEntries(
    SYNC_KEYS.map((key) => [key, valueFor(key)]),
  ) as unknown as SyncSnapshot;

export const emptySyncSnapshot = (): SyncSnapshot => snapshotFromKeys(() => []);

// Narrows a wider object (the bootstrap payload) to exactly the synced groups,
// so a baseline never carries a second, stale copy of dataVersion.
export const pickSyncSnapshot = (source: SyncSnapshot): SyncSnapshot =>
  snapshotFromKeys((key) => source[key]);

// JSON-equality per group. A single stringify of the whole snapshot would also
// work, but the per-group form stops at the first group that differs, so a huge
// calendar array is not re-serialized when a tiny group changed, and a
// mismatch's origin is obvious when debugging. `keys` narrows the check to a
// subset of the groups.
export function hasPendingChanges(
  current: SyncSnapshot,
  baseline: SyncSnapshot,
  keys: readonly SyncKey[] = SYNC_KEYS,
): boolean {
  return keys.some(
    (key) => JSON.stringify(baseline[key]) !== JSON.stringify(current[key]),
  );
}

function buildSyncInputs(
  current: SyncSnapshot,
  previous: SyncSnapshot,
): SyncInputs {
  return Object.fromEntries(
    SYNC_KEYS.map((key) => [
      key,
      { current: current[key], previous: previous[key] },
    ]),
  ) as unknown as SyncInputs;
}

export function createSyncLoop(ports: SyncLoopPorts): SyncLoop {
  const retryDelays = ports.retryDelaysMs ?? DEFAULT_RETRY_DELAYS_MS;
  const isDisabled = ports.isDisabled ?? (() => false);

  // Serialization guard. The debounce only cancels unfired timers; once a sync
  // is in flight, a second one dispatched in parallel would read the pre-bump
  // dataVersion, get rejected as stale, and wholesale-adopt a server snapshot
  // that lacks the newer edit — silent data loss with no actual concurrency.
  // All syncs funnel through runSync, which loops until quiet.
  let syncInFlight = false;
  let resyncQueued = false;
  let retryAttempt = 0;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;

  const runSync = async (): Promise<void> => {
    if (isDisabled()) return;
    if (syncInFlight) {
      resyncQueued = true;
      return;
    }
    syncInFlight = true;

    try {
      do {
        resyncQueued = false;
        const snapshot = ports.getSnapshot();
        const baseline = ports.getBaseline();
        if (!hasPendingChanges(snapshot, baseline)) break;

        try {
          const response = await handleServerTransaction(
            ports.transport,
            ports.getDataVersion(),
            buildSyncInputs(snapshot, baseline),
          );
          retryAttempt = 0;

          if (response.success) {
            // Advance to the snapshot that was actually sent — edits made
            // during the request stay diffable and trigger the next loop pass.
            ports.onSuccess(snapshot, response.newDataVersion);
          } else if (response.reason === "stale") {
            // Server rejected this sync because another writer moved the
            // dataVersion forward. Discard the in-flight edit and adopt the
            // server's current snapshot wholesale — partial application across
            // a DAG-shaped dataset can't be done safely.
            console.warn("Sync rejected as stale; adopting fresh server state");
            ports.onStale(response.freshState);
          } else {
            // The server received the diff and rejected it — replaying the
            // same diff would fail the same way, so snap back to the last
            // confirmed state rather than diverging further.
            console.warn("Server sync response not successful:", response);
            ports.onError();
          }
        } catch (error) {
          // Transport-level failure: the request may never have reached the
          // server. Rolling back would destroy real edits over a network blip
          // — keep local state and retry with backoff instead. If retries run
          // out, edits stay pending and the next state change re-triggers.
          const attempt = retryAttempt;
          if (attempt < retryDelays.length) {
            retryAttempt = attempt + 1;
            console.warn(
              `Sync transport error; retrying (${attempt + 1}/${retryDelays.length})`,
              error,
            );
            retryTimer = setTimeout(() => void runSync(), retryDelays[attempt]);
          } else {
            retryAttempt = 0;
            console.error(
              "Sync failed after retries; local edits stay pending",
              error,
            );
          }
          return;
        }
      } while (resyncQueued);
    } finally {
      syncInFlight = false;
    }
  };

  const dispose = () => {
    if (retryTimer) clearTimeout(retryTimer);
  };

  return { runSync, dispose };
}
