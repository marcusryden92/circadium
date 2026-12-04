Look and wording

1. Toggle style in settings. Five hand-made toggles (two-factor, scheduling) look different from the shared Switch used elsewhere on the same page. Recommended: use the shared Switch look for all.

Answer: Use the shared switch.

2. Fallback grey. Uncolored things use three different greys (#9ca3af, #8b8b8b, #888). Recommended: two named greys, one for categories and one for external calendar sources.

Answer: Are there not appropriate greys in the global theme or recipes?

3. Weekday lists. The item editor writes "Mon–Tue · Any time"; the engine console writes "Mon, Tue any time". Recommended: one style everywhere, in week order with runs collapsed, and one wording for "any time".

Answer: Recommendation sounds fine. Use the first style.

4. Travel period order. The travel matrix lists regular, rush, night; the edit modal lists rush, regular, night. Recommended: rush, regular, night.

Answer: Rush, regular, night is good.

5. Error text from server actions. Some settings forms show friendly error copy and others show the raw error. Recommended: the shared hook produces the friendly copy for every caller, Locations included.

Answer: Recommendation is fine.

Behaviour that looks like a bug today

6. Subtask location. Picking a location in the subtask drawer leaves "use parent location" on, so the engine ignores the pick. Recommended: the pick switches inheritance off, as item detail already does.

Answer: Recommendation is fine.

7. "Next on calendar" card. It looks only at the goal and its direct children, while the Schedule tab covers the whole subtree. Recommended: whole subtree.

Answer: Do it.

8. Alerts tab "placed" count. It counts every placed event in the calendar, not just this item's. Recommended: count only the item's subtree.

Answer: If you mean when viewing a goal in the detail view, only the item's subtree is correct.

9. Uncompleted list on the dashboard. Split-task chunks and recurring occurrences can never appear there. No recommendation: is that intended, or should they show?

Answer: Haven't thought of it. Sounds correct that they should show.

10. End of day in onboarding. A block ending 23:59 counts as 119 minutes in onboarding and 120 in the engine. Recommended: treat 23:59 as end of day everywhere, which also lets the category windows mini grid draw overnight windows.

Answer: Okay, do it.

11. Transport mode save. Three screens handle a failed save three ways (roll back, swallow, show a message). Recommended: apply immediately, roll back on failure and show the error.

Answer: Do it.

Product choices

12. Completed goals as nest targets. Capture and item detail offer completed goals under "file under a goal"; the library does not. Recommended: exclude them everywhere.

Answer: In some cases a goal might appear to be completed and you get new information, so it should still show. But perhaps we can make it a little more transparent and write completed, but still allowing it to be picked.

13. Transport mode labels. Locations says "Bike / Walk"; settings says "Cycling / Walking". No recommendation: pick one pair.

Answer: I guess both should be an option. If that doesn't work, pick walking. I think this has something to do with which ones are available in Google Distance API but not sure.

14. Queue category picker. It is a flat list, unlike every other category picker. Recommended: hierarchical with "No category".

Answer: Sounds good.

15. Picker lists at the ends. The search palette and two modals wrap around; the shared keyboard hook clamps. Recommended: wrap.

Answer: Not sure what this means, but sure, go with recommended.

16. Search ranking. The habit picker and library search do not use the shared ranking. Recommended: rank the habit picker with it; in the library, only trim the query.

Answer: Okay.

17. Graph lane order. The graph orders categories by sort order; every other list orders by name. Recommended: name order.

Answer: Sounds good. Ideally you should be able to minimize and drag categories/items as well to reorder vertically.

18. New category colors. New categories draw from an 18-color palette, 9 of which the color picker cannot offer again. Recommended: use the shared calendar palette.

Answer: Do it.

19. Field label. The same planner field is labelled "splitting" in one place and "chunking" in another. No recommendation: pick one word.

Answer: Sure, pick one.
