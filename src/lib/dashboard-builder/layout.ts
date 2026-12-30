/** Return a reordered copy without changing either input or widget identity. */
export function reorderWidgets<T>(widgets: readonly T[], from: number, to: number): T[] {
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < 0 || from >= widgets.length || to >= widgets.length) {
    return [...widgets];
  }
  const result = [...widgets];
  const [item] = result.splice(from, 1);
  result.splice(to, 0, item);
  return result;
}
