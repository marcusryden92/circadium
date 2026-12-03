import { Planner } from "@/types/prisma";

export function getTaskById(
  planner: Planner[],
  id: string
): Planner | undefined {
  return planner.find((task) => task.id === id);
}
