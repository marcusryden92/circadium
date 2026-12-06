// Type-only import: session.ts reads cookies through next/headers, and this
// predicate has to stay importable from client components.
import type { Session } from "@/lib/session/session";

/**
 * The admin tools show other people's data, so a password alone must not open
 * them: the session has to have signed in with the emailed code too.
 */
export const isAdminSession = (session: Session | null | undefined): boolean =>
  session?.user.role === "ADMIN" && session.twoFactorVerified;
