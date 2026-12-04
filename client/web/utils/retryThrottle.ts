// No imports on purpose: the root error boundary renders when the layout, and
// possibly the module graph around it, has failed.

// True at most once per window for a key, surviving the boundary remounting
// after a failed retry so a persistent error cannot loop. Recording the
// attempt is part of answering yes.
export function shouldRetryOnce(key: string, windowMs: number): boolean {
  const now = Date.now();
  const last = Number(sessionStorage.getItem(key) ?? "0");
  if (now - last > windowMs) {
    sessionStorage.setItem(key, String(now));
    return true;
  }
  return false;
}
