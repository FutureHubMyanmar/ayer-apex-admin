"use client";

import { Checkbox, UnstyledButton } from "@mantine/core";
import { createContext, useContext, useState, type ReactNode } from "react";
import { useTranslation } from "@/hooks/useTranslation";

type Selection = {
  ids: Set<string>;
  update: (ids: string[], checked: boolean) => void;
  clear: () => void;
  mm: boolean;
};
const SelectionContext = createContext<Selection | null>(null);

export function ExportSelectionProvider({ children, enabled = true }: { children: ReactNode; enabled?: boolean }) {
  const [ids, setIds] = useState(() => new Set<string>());
  const { lang } = useTranslation();
  function update(keys: string[], checked: boolean) {
    setIds(current => {
      const next = new Set(current);
      for (const key of keys) {
        if (checked) next.add(key);
        else next.delete(key);
      }
      return next;
    });
  }
  return <SelectionContext.Provider value={enabled ? { ids, update, clear: () => setIds(new Set()), mm: lang === "mm" } : null}>
    {children}
  </SelectionContext.Provider>;
}

export function useExportSelection() {
  return useContext(SelectionContext);
}

export function ExportSelectionCount() {
  const selection = useExportSelection();
  if (!selection?.ids.size) return null;
  return <UnstyledButton type="button" onClick={selection.clear} c="#b0163f" fz="xs" fw={600}
    aria-label={selection.mm ? "ရွေးထားသည်များ ရှင်းရန်" : "Clear selection"}>
    {selection.mm ? `ရွေးထားသည် ${selection.ids.size}` : `${selection.ids.size} selected`} ×
  </UnstyledButton>;
}

export function ExportSelectAll({ ids, label }: { ids: string[]; label?: string }) {
  const selection = useExportSelection();
  if (!selection) return null;
  const count = ids.filter(id => selection.ids.has(id)).length;
  return <Checkbox size="xs" color="#b0163f" label={label} aria-label={label ?? (selection.mm ? "ဤစာမျက်နှာရှိ အားလုံးရွေးရန်" : "Select all on this page")}
    disabled={!ids.length} checked={!!ids.length && count === ids.length} indeterminate={count > 0 && count < ids.length}
    onChange={event => selection.update(ids, event.currentTarget.checked)} />;
}

export function ExportSelectRow({ id, label }: { id: string; label?: string }) {
  const selection = useExportSelection();
  if (!selection) return null;
  return <Checkbox size="xs" color="#b0163f" aria-label={`${selection.mm ? "ရွေးရန်" : "Select"} ${label || id}`}
    checked={selection.ids.has(id)} onChange={event => selection.update([id], event.currentTarget.checked)} />;
}
