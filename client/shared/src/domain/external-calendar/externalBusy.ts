import {
  ExternalCalendarMode,
  type ExternalCalendarSource,
  type ExternalEvent,
} from "../../contracts";
import { parseModeExceptions } from "./modeExceptions";

// The busy rule over an already-parsed exception set, so a caller walking many
// events parses each source's exceptions once. An exception flips the source's
// default mode for that event; all-day events never block.
export function externalEventIsBusy(
  source: Pick<ExternalCalendarSource, "enabled" | "mode">,
  event: Pick<ExternalEvent, "uid" | "allDay">,
  exceptions: ReadonlySet<string>,
): boolean {
  if (!source.enabled || event.allDay) return false;
  return (
    (source.mode === ExternalCalendarMode.BUSY) !== exceptions.has(event.uid)
  );
}

// True busy-ness for a single event, shared by the renderer (tile + popover
// toggle state) and the engine's busy-block derivation, so a tile always
// agrees with what the scheduler actually blocked on.
export function isExternalEventBusy(
  source: Pick<ExternalCalendarSource, "enabled" | "mode" | "modeExceptions">,
  event: Pick<ExternalEvent, "uid" | "allDay">,
): boolean {
  return externalEventIsBusy(
    source,
    event,
    new Set(parseModeExceptions(source.modeExceptions)),
  );
}
