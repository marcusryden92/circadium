import { ChevronRight } from "lucide-react";
import clsx from "clsx";
import { listRow } from "@/lib/theme";
import {
  railRow,
  railRowActive,
  railRowNumber,
  railRowLabel,
  sheetRow,
  sheetRowActive,
  sheetRowNumber,
} from "./ArticleRow.css";

interface ArticleRowProps {
  variant: "rail" | "sheet";
  title: string;
  ordinal: number | undefined;
  active: boolean;
  onSelect: () => void;
}

export function ArticleRow({
  variant,
  title,
  ordinal,
  active,
  onSelect,
}: ArticleRowProps) {
  if (variant === "rail") {
    return (
      <button
        className={clsx(listRow(), railRow, active && railRowActive)}
        onClick={onSelect}
        aria-current={active ? "true" : undefined}
      >
        <span className={railRowNumber}>{ordinal}</span>
        <span className={railRowLabel}>{title}</span>
      </button>
    );
  }
  return (
    <button
      className={clsx(sheetRow, active && sheetRowActive)}
      onClick={onSelect}
      aria-current={active ? "true" : undefined}
    >
      <span className={sheetRowNumber}>{ordinal}</span>
      {title}
      {active && <ChevronRight size={15} strokeWidth={2} />}
    </button>
  );
}
