import { ActionIcon, Button, Menu } from "@mantine/core";
import { IconCheck, IconChevronDown, IconPlus, IconTrash } from "@tabler/icons-react";
import { maxColumns, maxSections, rowPatterns, type RowPattern } from "@/lib/dashboard-builder/templates";
import styles from "./designer.module.css";

function Widths({ pattern }: { pattern: RowPattern }) {
  return <span className={styles.widths} aria-hidden>
    {Array.from(pattern, (value, i) => <i key={i} style={{ flex: Number(value) }} />)}
  </span>;
}

function widthsLabel(pattern: RowPattern) {
  if (pattern === "32223") return "5 columns (wider ends)";
  const weights = Array.from(pattern, Number);
  const sum = weights.reduce((total, weight) => total + weight, 0);
  if (weights.every(weight => weight === weights[0])) {
    return weights.length === 1 ? "Full width" : weights.length + " equal columns";
  }
  return weights.map(weight => Math.round(100 * weight / sum) + "%").join(" · ");
}

export function RowLayout({ index, pattern, total, occupied = 0, onChange, onInsert, onColumn }: {
  index: number;
  pattern?: RowPattern;
  total: number;
  occupied?: number;
  onChange: (pattern: RowPattern | null) => void;
  onInsert?: (index: number, pattern: RowPattern) => void;
  onColumn?: () => void;
}) {
  const capacity = maxSections - total + (pattern?.length ?? 0);
  const removable = pattern && !occupied && total > pattern.length;
  return <div className={styles.rowLayout}>
    {pattern && <span>Row {index + 1}</span>}
    <Menu position="bottom-start" shadow="md" radius="md" width={280}>
      <Menu.Target>
        <Button size="compact-sm" variant="default" disabled={!capacity}
          aria-label={pattern ? "Change widths for row " + (index + 1) : "Add row"}
          leftSection={pattern ? <Widths pattern={pattern} /> : <IconPlus size={16} />}
          rightSection={<IconChevronDown size={14} />}>
          {pattern ? pattern.length + (pattern.length === 1 ? " column" : " columns") : "Add row"}
        </Button>
      </Menu.Target>
      <Menu.Dropdown className={styles.moveMenu}>
        <Menu.Label>Section widths</Menu.Label>
        {rowPatterns.map(value => <Menu.Item key={value} disabled={value.length < occupied || value.length > capacity}
          onClick={() => onChange(value)} leftSection={<Widths pattern={value} />}
          rightSection={value === pattern && <IconCheck size={16} />}>
          {widthsLabel(value)}
        </Menu.Item>)}
        {occupied > 1 && <Menu.Label>Move components out to use fewer sections.</Menu.Label>}
      </Menu.Dropdown>
    </Menu>
    {pattern && onColumn && <Button size="compact-sm" variant="default" leftSection={<IconPlus size={15} />}
      aria-label={"Add column to row " + (index + 1)} disabled={pattern.length >= maxColumns || total >= maxSections}
      title={pattern.length >= maxColumns ? "Maximum of six columns" : "Add a section at the end of this row"}
      onClick={onColumn}>Add column</Button>}
    {pattern && onInsert && <Menu position="bottom-start" shadow="md" radius="md">
      <Menu.Target>
        <Button size="compact-sm" variant="default" leftSection={<IconPlus size={15} />}
          rightSection={<IconChevronDown size={14} />} disabled={total >= maxSections}>Insert row</Button>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Label>Empty row with this layout</Menu.Label>
        <Menu.Item disabled={total + pattern.length > maxSections} onClick={() => onInsert(index, pattern)}>Insert above</Menu.Item>
        <Menu.Item disabled={total + pattern.length > maxSections} onClick={() => onInsert(index + 1, pattern)}>Insert below</Menu.Item>
        {pattern !== "4" && <>
          <Menu.Divider />
          <Menu.Label>One full-width section</Menu.Label>
          <Menu.Item onClick={() => onInsert(index, "4")}>Full width above</Menu.Item>
          <Menu.Item onClick={() => onInsert(index + 1, "4")}>Full width below</Menu.Item>
        </>}
      </Menu.Dropdown>
    </Menu>}
    {pattern && <ActionIcon variant="default" disabled={!removable}
      title={removable ? "Remove row" : occupied ? "Move or remove components first" : "Keep at least one row"}
      aria-label={"Remove row " + (index + 1)} onClick={() => onChange(null)}><IconTrash size={15} /></ActionIcon>}
    {!pattern && <span>{total} / {maxSections} sections</span>}
  </div>;
}
