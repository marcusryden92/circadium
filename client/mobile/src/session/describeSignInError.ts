import { ApiError } from "@circadium/shared/api/apiError";

/** A sentence for a failed sign-in, at the step it failed on. */
export function describeSignInError(
  error: unknown,
  step: "password" | "code",
): string {
  if (!(error instanceof ApiError)) return "Something went wrong. Try again.";
  if (error.status === 0) {
    return "Could not reach the server. Check your connection and try again.";
  }
  if (error.status === 429) return tryAgainLater(error.retryAfterSeconds);
  if (error.status >= 500) {
    return "Something went wrong on our side. Try again in a moment.";
  }
  if (error.status === 401) {
    return step === "code"
      ? "That code is wrong or has expired."
      : "Wrong email or password.";
  }
  return "Some of the details you entered were not accepted. Check them and try again.";
}

/** Covers the throttle and the account lockout; both say when to return. */
function tryAgainLater(seconds: number | undefined): string {
  if (seconds === undefined) return "Too many attempts. Try again later.";
  if (seconds < 60) {
    return `Too many attempts. Try again in ${seconds} second${seconds === 1 ? "" : "s"}.`;
  }
  const minutes = Math.ceil(seconds / 60);
  return `Too many attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
}
