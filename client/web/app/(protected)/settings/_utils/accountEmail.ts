import { isSignInProvider, PROVIDER_NAMES } from "@/lib/session/oauthSignIn";
import { joinWithAnd } from "@/utils/joinList";

const RELAY_DOMAIN = "@privaterelay.appleid.com";

/**
 * An address from Apple's Hide My Email: random, unknown to its owner, and
 * forwarded by Apple to their real inbox.
 */
export function isPrivateRelayEmail(email: string | undefined): boolean {
  return !!email && email.trim().toLowerCase().endsWith(RELAY_DOMAIN);
}

export const PRIVATE_RELAY_NOTE =
  "This is a private address from Apple's Hide My Email. Mail sent to it reaches your inbox.";

/** Why the email of an account without a password cannot be changed here. */
export function providerEmailNote(signInProviders: readonly string[] | undefined): string {
  const names = (signInProviders ?? [])
    .filter(isSignInProvider)
    .map((provider) => PROVIDER_NAMES[provider]);
  if (names.length === 0) {
    return "Your email comes from the account you sign in with and can't be changed here.";
  }
  const providers = joinWithAnd(names);
  return `You sign in with ${providers}, so your email comes from ${providers} and can't be changed here.`;
}
