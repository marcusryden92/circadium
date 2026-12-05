// Undo-history labels of the library's lifecycle actions, in the wording of
// the shared historyMessages catalog.
const q = (title: string | null | undefined) =>
  title && title.trim() ? `“${title.trim()}”` : "item";

export const lifecycleHistoryLabels = {
  restore: (ids: string[], titleOf: (id: string) => string | undefined) =>
    ids.length === 1 ? `restore ${q(titleOf(ids[0]))}` : `restore ${ids.length} items`,
  deletePermanently: (
    ids: string[],
    titleOf: (id: string) => string | undefined,
  ) =>
    ids.length === 1
      ? `delete ${q(titleOf(ids[0]))} permanently`
      : `delete ${ids.length} items permanently`,
};
