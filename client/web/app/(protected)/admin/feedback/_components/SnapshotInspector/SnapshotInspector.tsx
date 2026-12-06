"use client";

import { useMemo } from "react";
import { WEEKDAY_LONG_LABELS } from "@circadium/shared/domain/weekdays";
import { space } from "@/lib/theme/scales";
import { capitalize } from "@/utils/renderEngineMessage";
import { PRIORITY_DEFAULT } from "@circadium/shared/domain/plannerPriority";
import {
  inspector,
  section,
  sectionHead,
  overviewGrid,
  statChip,
  treeRoot,
  rootSummaryRow,
  rootTitle,
  chip,
  chipAccent,
  childList,
  nodeRow,
  nodeTitle,
  plainRow,
  rowKicker,
  emptyNote,
  subGroup,
  subGroupTitle,
} from "./SnapshotInspector.css";
import {
  TEMPLATE_DAY_ORDER,
  buildSnapshotIndex,
  formatDate,
  formatMinutes,
  type Snapshot,
  type SnapshotPlanner,
} from "./snapshotIndex";

function PlannerChips({
  node,
  categoryName,
  locationName,
}: {
  node: SnapshotPlanner;
  categoryName?: string | null;
  locationName?: string | null;
}) {
  const duration = formatMinutes(node.duration);
  const deadline = formatDate(node.deadline);
  const starts = formatDate(node.starts);
  return (
    <>
      {node.plannerType && <span className={chipAccent}>{node.plannerType}</span>}
      {duration && <span className={chip}>{duration}</span>}
      {starts && <span className={chip}>starts {starts}</span>}
      {deadline && <span className={chip}>due {deadline}</span>}
      {node.recurrence && <span className={chip}>repeats</span>}
      {node.splitting && <span className={chip}>split</span>}
      {node.linkedItemId && <span className={chip}>detour link</span>}
      {node.isReady === false && <span className={chip}>not ready</span>}
      {typeof node.priority === "number" && node.priority !== PRIORITY_DEFAULT && (
        <span className={chip}>priority {node.priority}</span>
      )}
      {categoryName && <span className={chip}>{categoryName}</span>}
      {locationName && <span className={chip}>@ {locationName}</span>}
    </>
  );
}

export function SnapshotInspector({ data }: { data: Record<string, unknown> }) {
  const snapshot = data as Snapshot;

  const {
    planners,
    categories,
    locations,
    plannerById,
    categoryNameById,
    locationNameById,
    childrenByParent,
    roots,
    untriaged,
    categoryChildren,
    templatesByDay,
    habitsByBucket,
    habitItemsByHabit,
  } = useMemo(() => buildSnapshotIndex(snapshot), [snapshot]);

  const plannerTitle = (id: string | undefined): string =>
    (id && plannerById.get(id)?.title) || "Unknown item";

  const renderChildren = (parentId: string, depth: number) => {
    const children = childrenByParent.get(parentId) ?? [];
    if (children.length === 0) return null;
    return (
      <div className={childList} style={{ paddingLeft: depth * 16 }}>
        {children.map((child) => (
          <div key={child.id}>
            <div className={nodeRow}>
              <span className={nodeTitle}>{child.title ?? "Untitled"}</span>
              <PlannerChips
                node={child}
                locationName={
                  child.locationId
                    ? locationNameById.get(child.locationId)
                    : null
                }
              />
            </div>
            {renderChildren(child.id, depth + 1)}
          </div>
        ))}
      </div>
    );
  };

  const renderCategoryTree = (parentId: string | null, depth: number) => {
    const children = categoryChildren.get(parentId) ?? [];
    if (children.length === 0) return null;
    return (
      <>
        {children.map((category) => (
          <div key={category.id} style={{ paddingLeft: depth * 16 }}>
            <div className={nodeRow}>
              <span className={nodeTitle}>{category.name ?? "Unnamed"}</span>
              {category.useTimeWindows &&
                (category.timeSlots?.length ?? 0) > 0 && (
                  <span className={chipAccent}>windows</span>
                )}
              {category.isStrict && <span className={chip}>strict</span>}
              {category.confineToOwnWindows && (
                <span className={chip}>own windows only</span>
              )}
              {category.locationId && (
                <span className={chip}>
                  @ {locationNameById.get(category.locationId) ?? "Unknown"}
                </span>
              )}
            </div>
            {(category.timeSlots ?? []).map((window) => (
              <div
                key={window.id}
                className={plainRow}
                style={{ paddingLeft: space["4"] }}
              >
                <span className={rowKicker}>
                  {typeof window.day === "number"
                    ? WEEKDAY_LONG_LABELS[window.day] ?? `Day ${window.day}`
                    : "?"}
                </span>
                {window.startTime}–{window.endTime}
              </div>
            ))}
            {renderCategoryTree(category.id, depth + 1)}
          </div>
        ))}
      </>
    );
  };

  const counts: [string, number][] = [
    ["items", planners.length],
    ["templates", (snapshot.weeklyTemplates ?? []).length],
    ["categories", categories.length],
    ["locations", locations.length],
    ["queues", (snapshot.queues ?? []).length],
    ["dependencies", (snapshot.dependencies ?? []).length],
    ["habits", (snapshot.habits ?? []).length],
    ["calendar events", (snapshot.calendarEvents ?? []).length],
    ["external sources", (snapshot.externalCalendarSources ?? []).length],
    ["completions", (snapshot.occurrenceCompletions ?? []).length],
  ];

  return (
    <div className={inspector}>
      <div className={section}>
        <div className={sectionHead}>Overview</div>
        <div className={plainRow}>
          {snapshot.profile?.name ?? "Unnamed user"} ·{" "}
          {snapshot.profile?.email ?? "no email"} · exported{" "}
          {formatDate(snapshot.meta?.exportedAt) ?? "unknown"}
        </div>
        <div className={overviewGrid}>
          {counts.map(([label, count]) => (
            <span key={label} className={statChip}>
              {count} {label}
            </span>
          ))}
        </div>
      </div>

      <div className={section}>
        <div className={sectionHead}>Items ({roots.length} top-level)</div>
        {roots.length === 0 ? (
          <span className={emptyNote}>No triaged top-level items.</span>
        ) : (
          roots.map((root) => (
            <details key={root.id} className={treeRoot}>
              <summary>
                <span className={rootSummaryRow}>
                  <span className={rootTitle}>{root.title ?? "Untitled"}</span>
                  <PlannerChips
                    node={root}
                    categoryName={
                      root.categoryId
                        ? categoryNameById.get(root.categoryId)
                        : null
                    }
                    locationName={
                      root.locationId
                        ? locationNameById.get(root.locationId)
                        : null
                    }
                  />
                </span>
              </summary>
              {renderChildren(root.id, 1) ?? (
                <div className={plainRow}>No subtasks.</div>
              )}
            </details>
          ))
        )}
        {untriaged.length > 0 && (
          <details className={treeRoot}>
            <summary>
              <span className={rootSummaryRow}>
                <span className={rootTitle}>
                  Untriaged capture inbox ({untriaged.length})
                </span>
              </span>
            </summary>
            <div className={childList}>
              {untriaged.map((jot) => (
                <div key={jot.id} className={nodeRow}>
                  <span className={nodeTitle}>{jot.title ?? "Untitled"}</span>
                </div>
              ))}
            </div>
          </details>
        )}
      </div>

      <div className={section}>
        <div className={sectionHead}>Week templates</div>
        {(snapshot.weeklyTemplates ?? []).length === 0 ? (
          <span className={emptyNote}>No weekly templates.</span>
        ) : (
          TEMPLATE_DAY_ORDER.filter((day) => templatesByDay.has(day)).map(
            (day) => (
              <div key={day}>
                {(templatesByDay.get(day) ?? []).map((template) => (
                  <div key={template.id} className={plainRow}>
                    <span className={rowKicker}>
                      {capitalize(day)}
                    </span>
                    {template.startTime} ·{" "}
                    {formatMinutes(template.duration) ?? "?"} ·{" "}
                    {template.title ?? "Untitled"}
                    {template.locationId && (
                      <span className={chip}>
                        @{" "}
                        {locationNameById.get(template.locationId) ??
                          "Unknown"}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ),
          )
        )}
      </div>

      <div className={section}>
        <div className={sectionHead}>Categories</div>
        {categories.length === 0 ? (
          <span className={emptyNote}>No categories.</span>
        ) : (
          renderCategoryTree(null, 0)
        )}
      </div>

      <div className={section}>
        <div className={sectionHead}>Queues</div>
        {(snapshot.queues ?? []).length === 0 ? (
          <span className={emptyNote}>No queues.</span>
        ) : (
          (snapshot.queues ?? []).map((queue) => (
            <div key={queue.id} className={subGroup}>
              <span className={subGroupTitle}>
                {queue.title ?? "Untitled queue"}
                {queue.categoryId && (
                  <>
                    {" "}
                    <span className={chip}>
                      {categoryNameById.get(queue.categoryId) ?? "Unknown"}
                    </span>
                  </>
                )}
              </span>
              {[...(queue.members ?? [])]
                .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
                .map((member, index) => (
                  <div key={member.plannerId ?? index} className={plainRow}>
                    <span className={rowKicker}>{index + 1}.</span>
                    {plannerTitle(member.plannerId)}
                  </div>
                ))}
            </div>
          ))
        )}
      </div>

      <div className={section}>
        <div className={sectionHead}>Dependencies</div>
        {(snapshot.dependencies ?? []).length === 0 ? (
          <span className={emptyNote}>No dependencies.</span>
        ) : (
          (snapshot.dependencies ?? []).map((edge, index) => (
            <div key={index} className={plainRow}>
              {plannerTitle(edge.predecessorId)} → before →{" "}
              {plannerTitle(edge.successorId)}
            </div>
          ))
        )}
      </div>

      <div className={section}>
        <div className={sectionHead}>Habits</div>
        {(snapshot.habits ?? []).length === 0 ? (
          <span className={emptyNote}>No habit trackers.</span>
        ) : (
          [
            ...(snapshot.habitBuckets ?? []).map(
              (bucket) => [bucket.id, bucket.name ?? "Unnamed"] as const,
            ),
            [null, "Unsorted"] as const,
          ]
            .filter(([bucketId]) => (habitsByBucket.get(bucketId) ?? []).length > 0)
            .map(([bucketId, bucketName]) => (
              <div key={bucketId ?? "unsorted"} className={subGroup}>
                <span className={subGroupTitle}>{bucketName}</span>
                {(habitsByBucket.get(bucketId) ?? []).map((habit) => (
                  <div key={habit.id} className={plainRow}>
                    <span className={rowKicker}>{habit.name ?? "Unnamed"}</span>
                    {(habitItemsByHabit.get(habit.id) ?? [])
                      .map((plannerId) => plannerTitle(plannerId))
                      .join(", ") || "no tracked items"}
                  </div>
                ))}
              </div>
            ))
        )}
      </div>
    </div>
  );
}
