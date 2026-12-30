export type History<T> = { past: T[]; future: T[] };
const limit = 50;

export function recordChange<T>(history: History<T>, current: T): History<T> {
  return { past: [...history.past, current].slice(-limit), future: [] };
}

export function undoChange<T>(history: History<T>, current: T): { history: History<T>; value: T } | null {
  if (!history.past.length) return null;
  return {
    history: { past: history.past.slice(0, -1), future: [...history.future, current].slice(-limit) },
    value: history.past[history.past.length - 1],
  };
}

export function redoChange<T>(history: History<T>, current: T): { history: History<T>; value: T } | null {
  if (!history.future.length) return null;
  return {
    history: { past: [...history.past, current].slice(-limit), future: history.future.slice(0, -1) },
    value: history.future[history.future.length - 1],
  };
}
