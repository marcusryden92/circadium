export type CalendarRenderer = "fullcalendar" | "own";

// The own renderer draws /calendar. ?renderer=fullcalendar is the escape hatch
// for the bake period; ?renderer=own predates the default and any other value
// also lands on the own renderer, so old links keep working.
export function rendererFromParam(value: string | null): CalendarRenderer {
  return value === "fullcalendar" ? "fullcalendar" : "own";
}
