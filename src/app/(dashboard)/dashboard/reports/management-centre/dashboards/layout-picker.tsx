"use client";

import { useState } from "react";
import { Button, Group, Modal, Text } from "@mantine/core";
import { IconCheck } from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import { templates, templateIds, templateName, type TemplateId } from "@/lib/dashboard-builder/templates";
import styles from "./designer.module.css";

const palette = ["#b7293c", "#567693", "#ce8127", "#148777", "#7655a7"];
function Sample({ index }: { index: number }) {
  return <svg viewBox="0 0 90 62" aria-hidden="true" className={styles.sample}>
    {index === 0 ? palette.map((color, i) => <circle key={color} cx="45" cy="31" r="18"
      stroke={color} fill="none" strokeWidth="10" pathLength="100" strokeDasharray="19 81" strokeDashoffset={-20 * i} />)
      : index === 2 ? [45, 29, 58, 36, 66].map((width, i) => <rect key={i} x="11" y={9 + 9 * i} width={width} height="6" rx="1" fill={palette[i]} />)
      : index === 4 ? <><path d="M8 48 L23 35 L36 42 L49 20 L63 27 L81 9" stroke={palette[0]} strokeWidth="3" fill="none" />
        <path d="M8 39 L23 43 L36 28 L49 34 L63 22 L81 29" stroke={palette[1]} strokeWidth="2" fill="none" /></>
      : [41, 20, 30, 45, 17, 33, 25, 40].map((h, i) => <rect key={i} x={9 + 9 * i} y={54 - h} width="6" height={h} rx="1" fill={palette[(index + i) % 3]} />)}
  </svg>;
}

function Diagram({ id, preview = false }: { id: TemplateId; preview?: boolean }) {
  return <div className={styles.diagram} data-preview={preview} aria-hidden="true">
    {templates[id].slots.map((slot, index) => <div key={index}
      style={{ gridColumn: (slot.x + 1) + " / span " + slot.w, gridRow: (slot.y + 1) + " / span " + slot.h }}>
      {preview && <Sample index={index} />}
    </div>)}
  </div>;
}

export function LayoutPicker({ initial, count = 0, onClose, onChoose }: {
  initial?: TemplateId; count?: number; onClose: () => void; onChoose: (id: TemplateId) => void;
}) {
  const [selected, select] = useState<TemplateId>(initial ?? "custom");
  const mm = useTranslation().lang === "mm";
  const current = templates[selected];
  return <Modal opened onClose={onClose} size={860} centered title={mm ? "အပြင်အဆင် ရွေးပါ" : "Choose Layout"}
    classNames={{ content: styles.dialog, title: styles.dialogTitle }}>
    <Text size="sm" c="dimmed" mb="lg">{count ? "Choose a layout with room for all your components." :
      mm ? "ဒက်ရှ်ဘုတ်အသစ်အတွက် အပြင်အဆင် ရွေးပါ။" : "Choose a layout to create a dashboard."}</Text>
    <div className={styles.picker}>
      <div className={styles.options} role="group" aria-label="Dashboard layouts">
        {templateIds.map(id => {
          const item = templates[id];
          return <button key={id} className={styles.choice} type="button" aria-pressed={selected === id}
            aria-label={templateName(id)} disabled={id !== "custom" && item.slots.length < count} onClick={() => select(id)}>
            {selected === id && <IconCheck size={17} className={styles.check} />}
            <Diagram id={id} />
            <span>{item.columns}-Column</span><strong>{item.name}</strong>
          </button>;
        })}
      </div>
      <div className={styles.example} aria-live="polite">
        <Diagram id={selected} preview />
        <Text fw={650} mt="md" size="sm">{templateName(selected)}</Text>
        <Text size="sm" c="dimmed" mt={6}>{current.description}</Text>
      </div>
    </div>
    <Group justify="flex-end" mt="lg" gap="xs">
      <Button variant="default" onClick={onClose}>{mm ? "မလုပ်တော့ပါ" : "Cancel"}</Button>
      <Button className={styles.primary} onClick={() => onChoose(selected)}>{initial ? "Apply layout" : mm ? "ဖန်တီးရန်" : "Create"}</Button>
    </Group>
  </Modal>;
}
