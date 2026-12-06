// How long ago a row was scheduled, without judging it: no "late" or
// "missed".
export function uncompletedAgeLabel(daysAgo: number): string {
  return daysAgo <= 0 ? "today" : `${daysAgo}d ago`;
}
