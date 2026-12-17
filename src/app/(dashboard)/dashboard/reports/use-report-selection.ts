import { useState } from "react";

export function useReportSelection(pageIds: string[]) {
  const [selected, setSelected] = useState(() => new Set<string>());
  const selectedCount = pageIds.filter((id) => selected.has(id)).length;

  function updateSelection(ids: string[], checked: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      for (const id of ids) {
        if (checked) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }

  return {
    hasSelection: selected.size > 0,
    allChecked: pageIds.length > 0 && selectedCount === pageIds.length,
    someChecked: selectedCount > 0 && selectedCount < pageIds.length,
    isChecked: (id: string) => selected.has(id),
    setChecked: (id: string, checked: boolean) => updateSelection([id], checked),
    setPageChecked: (checked: boolean) => updateSelection(pageIds, checked),
  };
}
