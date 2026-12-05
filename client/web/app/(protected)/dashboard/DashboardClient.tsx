"use client";

import { useState } from "react";
import { DashboardHeader } from "./_components/DashboardHeader/DashboardHeader";
import { AgendaCard } from "./_components/AgendaCard/AgendaCard";
import { CatchUpOverlay } from "./_components/CatchUpOverlay/CatchUpOverlay";
import { PriorityGoalsCard } from "./_components/PriorityGoalsCard/PriorityGoalsCard";
import { buildCatchUpQueue } from "./_data/buildCatchUpQueue";
import { useDashboardData } from "./_hooks/useDashboardData";
import { page, gridWrap, rightCol } from "./page.css";

export function DashboardClient() {
  const {
    isLoaded,
    greetingText,
    dateText,
    summary,
    uncompleted,
    olderUncompleted,
    lifecycleBar,
    agendaRows,
    goals,
    openItem,
    completeUncompleted,
    postponeUncompleted,
    dropUncompleted,
    parkItemFromBar,
    keepActiveFromBar,
    stopAskingToPark,
    resumeFromBar,
    remindLater,
  } = useDashboardData();
  const [catchUpQueue, setCatchUpQueue] = useState<string[] | null>(null);

  return (
    <div className={page}>
      <DashboardHeader
        greetingText={greetingText}
        dateText={dateText}
        summary={summary}
      />

      <div className={gridWrap}>
        <AgendaCard
          isLoaded={isLoaded}
          uncompleted={uncompleted}
          agendaRows={agendaRows}
          summary={summary}
          onOpenItem={openItem}
          onCompleteUncompleted={completeUncompleted}
          onPostponeUncompleted={postponeUncompleted}
          onDropUncompleted={dropUncompleted}
          lifecycleBar={lifecycleBar}
          onCatchUp={() => setCatchUpQueue(buildCatchUpQueue(olderUncompleted))}
          onParkItem={parkItemFromBar}
          onKeepActive={keepActiveFromBar}
          onStopAsking={stopAskingToPark}
          onResumeItem={resumeFromBar}
          onRemindLater={remindLater}
        />

        <div className={rightCol}>
          <PriorityGoalsCard
            isLoaded={isLoaded}
            goals={goals}
            onOpenGoal={openItem}
          />
        </div>
      </div>

      <CatchUpOverlay
        queue={catchUpQueue}
        older={olderUncompleted}
        onDone={completeUncompleted}
        onNotYet={postponeUncompleted}
        onDrop={dropUncompleted}
        onClose={() => setCatchUpQueue(null)}
      />
    </div>
  );
}
