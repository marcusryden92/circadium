import type { Habit, HabitBucket } from "@/types/prisma";

// A habit shows its own color, then its bucket's. A bucket heading has no
// habit, so it passes null and shows the bucket's color alone.
export function habitColor(
  habit: Pick<Habit, "color"> | null,
  bucket: Pick<HabitBucket, "color"> | null | undefined,
): string | null {
  return habit?.color ?? bucket?.color ?? null;
}
