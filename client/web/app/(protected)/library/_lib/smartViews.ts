import {
  AlertTriangle,
  Archive,
  Calendar,
  CalendarDays,
  CheckCircle2,
  CirclePause,
  Flag,
  Inbox,
  SquareParking,
  Target,
  Trash2,
} from "lucide-react";
import type { SmartView } from "@circadium/shared/domain/plannerStatus";

export const SMART_VIEWS: Array<{
  key: SmartView;
  label: string;
  icon: typeof Inbox;
  alert?: boolean;
}> = [
  { key: "today", label: "Today", icon: Calendar },
  { key: "this-week", label: "This week", icon: CalendarDays },
  { key: "inbox", label: "Inbox", icon: Inbox },
  { key: "overdue", label: "Overdue", icon: AlertTriangle, alert: true },
  { key: "all-goals", label: "All goals", icon: Target },
  { key: "all-plans", label: "All plans", icon: Flag },
  { key: "done-7d", label: "Done · 7d", icon: CheckCircle2 },
  { key: "paused", label: "Paused", icon: CirclePause },
  { key: "parking-lot", label: "Parking Lot", icon: SquareParking },
  { key: "archive", label: "Archive", icon: Archive },
  { key: "trash", label: "Trash", icon: Trash2 },
];
