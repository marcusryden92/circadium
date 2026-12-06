// Where the onboarding page is being shown. The list below is data rather
// than markup because each platform adds the entries only it can offer (a
// phone can read its own calendars) without the page being reworked.
export type ImportSurface = "web" | "phone";

export type CalendarImportEntry = {
  id: string;
  label: string;
  surfaces: readonly ImportSurface[];
  behavior:
    // Sign in at the provider; the browser leaves and comes back.
    | { kind: "oauth"; provider: "google" | "microsoft" }
    // A pasted subscription link, optionally with instructions to find it.
    | { kind: "link"; instructions: "apple" | null; hint: string };
};

export const CALENDAR_IMPORT_ENTRIES: readonly CalendarImportEntry[] = [
  {
    id: "google",
    label: "Google",
    surfaces: ["web"],
    behavior: { kind: "oauth", provider: "google" },
  },
  {
    id: "microsoft",
    label: "Microsoft",
    surfaces: ["web"],
    behavior: { kind: "oauth", provider: "microsoft" },
  },
  {
    id: "apple",
    label: "Apple",
    surfaces: ["web"],
    behavior: {
      kind: "link",
      instructions: "apple",
      hint: "Paste the public calendar link from Apple Calendar.",
    },
  },
  {
    id: "other",
    label: "Other calendar",
    surfaces: ["web"],
    behavior: {
      kind: "link",
      instructions: null,
      hint: "Any calendar that offers a subscription or ICS link.",
    },
  },
];

export function entriesForSurface(
  surface: ImportSurface,
  entries: readonly CalendarImportEntry[] = CALENDAR_IMPORT_ENTRIES,
): CalendarImportEntry[] {
  return entries.filter((entry) => entry.surfaces.includes(surface));
}

// Skipping is the expected path, so the page offers it until something has
// actually been added; then the same slot becomes Continue.
export function primaryAction(addedCount: number): "skip" | "continue" {
  return addedCount > 0 ? "continue" : "skip";
}

const LINK_SCHEME = /^(https?|webcal):\/\/\S+$/i;
const MAX_LINK_LENGTH = 2048;

// A cheap shape check so the button stays off for text that cannot be a
// subscription link; the server does the real validation and normalizing.
export function looksLikeCalendarLink(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length <= MAX_LINK_LENGTH && LINK_SCHEME.test(trimmed);
}

// The keyword the server's connect endpoint reads to send the callback back to
// the dashboard (where the onboarding overlay resumes) instead of Settings.
export const ONBOARDING_CONNECT_FROM = "onboarding";

export function onboardingConnectPath(connectPath: string): string {
  return `${connectPath}?from=${ONBOARDING_CONNECT_FROM}`;
}

export type ProviderReturn = "connected" | "error";

// What the OAuth callback left in the query string for one provider. Any value
// other than "connected" counts as a failure.
export function readProviderReturn(
  params: URLSearchParams,
  param: string,
): ProviderReturn | null {
  const flag = params.get(param);
  if (!flag) return null;
  return flag === "connected" ? "connected" : "error";
}
