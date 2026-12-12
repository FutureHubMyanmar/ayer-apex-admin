"use client";

import { useEffect, useState } from "react";
import { parseHiddenColumns, toggleHiddenColumn } from "@/lib/admin-ui/table-column-visibility";

type VisibilityState = { storageKey: string; hidden: string[]; ready: boolean; storageError: boolean };
type VisibilityMigration = { previousTableId: string; migrate: (raw: string) => string };

/** Use a stable, page-specific table ID so preferences are independent of language and filters. */
export function useTableColumnVisibility(tableId: string, dataKeys: readonly string[], hasSerial = false, migrations?: readonly VisibilityMigration[]) {
  const storageKey = `sky-haven:table-columns:v1:${tableId}`;
  const keysSignature = JSON.stringify(dataKeys);
  const [state, setState] = useState<VisibilityState>({ storageKey, hidden: [], ready: false, storageError: false });

  useEffect(() => {
    const keys = JSON.parse(keysSignature) as string[];
    const restore = (raw: string | null, storageError = false) => setState({ storageKey, hidden: parseHiddenColumns(raw, keys, hasSerial), ready: true, storageError });
    let raw: string | null = null;
    let storageError = false;
    try {
      raw = window.localStorage.getItem(storageKey);
      if (raw === null && migrations) {
        for (const migration of migrations) {
          const previous = window.localStorage.getItem(`sky-haven:table-columns:v1:${migration.previousTableId}`);
          if (previous !== null) {
            raw = migration.migrate(previous);
            try { window.localStorage.setItem(storageKey, raw); } catch { storageError = true; }
            break;
          }
        }
      }
    } catch { storageError = true; }
    restore(raw, storageError);
    const onStorage = (event: StorageEvent) => {
      if (event.key === storageKey || event.key === null) restore(event.key === null ? null : event.newValue);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [storageKey, keysSignature, hasSerial, migrations]);

  const ready = state.storageKey === storageKey && state.ready;
  const hidden = ready ? state.hidden : [];
  const save = (next: string[]) => {
    let storageError = false;
    try { window.localStorage.setItem(storageKey, JSON.stringify(next)); } catch { storageError = true; }
    setState({ storageKey, hidden: next, ready: true, storageError });
  };
  return {
    ready,
    hidden,
    storageError: ready && state.storageError,
    isVisible: (key: string) => !hidden.includes(key),
    toggle: (key: string) => { if (ready) save(toggleHiddenColumn(hidden, key, dataKeys, hasSerial)); },
    showAll: () => { if (ready) save([]); },
  };
}

export type TableColumnVisibility = ReturnType<typeof useTableColumnVisibility>;
