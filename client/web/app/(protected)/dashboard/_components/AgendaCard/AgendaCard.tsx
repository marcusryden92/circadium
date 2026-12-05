import Link from "next/link";
import { Button, Caption, CategoryDot, Loader, vars } from "@/components/ui";
import { TYPE_COLOR } from "../../_constants";
import { useFlashAction } from "../../_hooks/useFlashAction";
import type { RemindOffset } from "@circadium/shared/domain/plannerPromptAnswers";
import type {
  AgendaRow,
  DashboardSummary,
  LifecycleBarModel,
  UncompletedItem,
} from "../../_data/types";
import { AgendaItemRow } from "../AgendaItemRow/AgendaItemRow";
import { LifecycleBar } from "../LifecycleBar/LifecycleBar";
import { UncompletedItemRow } from "../UncompletedItemRow/UncompletedItemRow";
import {
  leftCard,
  leftCardHeader,
  leftCardTitle,
  openCalendarLink,
  agendaList,
  agendaRows as agendaRowsClass,
  agendaEmpty,
  agendaSection,
  agendaSectionHeader,
  agendaSectionHeaderText,
  agendaSectionHeaderCount,
  agendaGroup,
  agendaGroupHeader,
  agendaGroupHeaderText,
} from "./AgendaCard.css";
import { pluralize } from "@/utils/pluralize";

type Props = {
  isLoaded: boolean;
  uncompleted: UncompletedItem[];
  agendaRows: AgendaRow[];
  summary: DashboardSummary;
  onOpenItem: (plannerId: string) => void;
  onCompleteUncompleted: (item: UncompletedItem) => void;
  onPostponeUncompleted: (item: UncompletedItem) => void;
  onDropUncompleted: (item: UncompletedItem) => void;
  lifecycleBar: LifecycleBarModel | null;
  onCatchUp: () => void;
  onParkItem: (plannerId: string) => void;
  onKeepActive: (plannerId: string) => void;
  onStopAsking: (plannerId: string) => void;
  onResumeItem: (plannerId: string) => void;
  onRemindLater: (plannerId: string, offset: RemindOffset) => void;
};

export function AgendaCard({
  isLoaded,
  uncompleted,
  agendaRows,
  summary,
  onOpenItem,
  onCompleteUncompleted,
  onPostponeUncompleted,
  onDropUncompleted,
  lifecycleBar,
  onCatchUp,
  onParkItem,
  onKeepActive,
  onStopAsking,
  onResumeItem,
  onRemindLater,
}: Props) {
  const flash = useFlashAction();
  const hasAnyAgenda = agendaRows.length > 0 || uncompleted.length > 0;

  return (
    <div className={leftCard}>
      <div className={leftCardHeader}>
        <h2 className={leftCardTitle}>Agenda</h2>
        <Link href="/calendar" className={openCalendarLink}>
          <Button variant="solid" size="sm">
            Open calendar →
          </Button>
        </Link>
      </div>
      <div className={agendaList}>
        {isLoaded && lifecycleBar && (
          <LifecycleBar
            model={lifecycleBar}
            onCatchUp={onCatchUp}
            onPark={onParkItem}
            onKeepActive={onKeepActive}
            onStopAsking={onStopAsking}
            onResume={onResumeItem}
            onRemindLater={onRemindLater}
          />
        )}
        <div className={agendaRowsClass}>
          {!isLoaded ? (
            <div className={agendaEmpty}>
              <Loader size="md" label="Loading today's agenda" />
            </div>
          ) : !hasAnyAgenda ? (
            <div className={agendaEmpty}>
              <Caption>Nothing scheduled for today.</Caption>
            </div>
          ) : (
            <>
              {uncompleted.length > 0 && (
                <div className={agendaSection}>
                  <div
                    className={agendaSectionHeader}
                    style={{
                      borderBottom: `2px solid ${vars.status.success}`,
                    }}
                  >
                    <span className={agendaSectionHeaderText}>Uncompleted</span>
                    <span className={agendaSectionHeaderCount}>
                      {uncompleted.length}{" "}
                      {pluralize(uncompleted.length, "item")}
                    </span>
                  </div>
                  {uncompleted.map((item) => (
                    <UncompletedItemRow
                      key={item.id}
                      item={item}
                      flash={flash.toneFor(item.id)}
                      onOpen={onOpenItem}
                      onComplete={() =>
                        flash.run(item.id, "success", () =>
                          onCompleteUncompleted(item),
                        )
                      }
                      onPostpone={() =>
                        flash.run(item.id, "info", () =>
                          onPostponeUncompleted(item),
                        )
                      }
                      onDrop={() =>
                        flash.run(item.id, "info", () =>
                          onDropUncompleted(item),
                        )
                      }
                    />
                  ))}
                </div>
              )}

              {agendaRows.length > 0 && (
                <div className={agendaSection}>
                  <div
                    className={agendaSectionHeader}
                    style={{
                      borderBottom: `2px solid ${vars.status.info}`,
                    }}
                  >
                    <span className={agendaSectionHeaderText}>Today</span>
                    <span className={agendaSectionHeaderCount}>
                      {summary.itemCount} {pluralize(summary.itemCount, "item")}
                    </span>
                  </div>
                  {agendaRows.map((row, i) => {
                    const headerColor = TYPE_COLOR[row.header.kind];
                    const parts: string[] = [row.header.kind.toUpperCase()];
                    if (row.header.categoryName) {
                      parts.push(row.header.categoryName);
                    }
                    if (row.items.length > 1) {
                      parts.push(`${row.items.length} items`);
                    }
                    return (
                      <div
                        key={`group-${i}-${row.items[0].id}`}
                        className={agendaGroup}
                      >
                        <div className={agendaGroupHeader}>
                          <CategoryDot
                            color={headerColor}
                            size={7}
                            glow={false}
                          />
                          <span className={agendaGroupHeaderText}>
                            {parts.join(" · ")}
                          </span>
                        </div>
                        {row.items.map((item) => (
                          <AgendaItemRow
                            key={item.id}
                            item={item}
                            onClick={onOpenItem}
                          />
                        ))}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
