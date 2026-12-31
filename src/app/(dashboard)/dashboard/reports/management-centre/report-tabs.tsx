"use client";

import { Group, Select } from "@mantine/core";
import s from "./management.module.css";
import overview from "./overview.module.css";

export function ReportTabs({ names, active, onChange }: {
  names: (string | { value: string; label: string })[];
  active: string;
  onChange: (value: string) => void;
}) {
  const options = names.map(item => typeof item === "string" ? { value: item, label: item } : item);
  return <>
    <Select className={`${s.reportSelect} ${overview.reportSelect}`} aria-label="Choose report" data={options} value={active}
      allowDeselect={false} onChange={value => value && onChange(value)} />
    <Group className={s.tabs} gap={6} role="group" aria-label="Choose report">
      {options.map(({ value, label }) => <button key={value} type="button" aria-pressed={value === active}
        onClick={() => onChange(value)}>{label}</button>)}
    </Group>
  </>;
}
