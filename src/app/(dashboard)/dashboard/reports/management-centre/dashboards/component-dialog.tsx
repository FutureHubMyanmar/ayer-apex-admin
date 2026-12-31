"use client";

import { useState } from "react";
import { Button, Group, Modal, Stack, Text } from "@mantine/core";
import { useTranslation } from "@/hooks/useTranslation";
import { dashboardConfigSchema, type DashboardConfig, type DashboardWidget } from "@/lib/dashboard-builder/schemas";
import { ComponentFields } from "./component-fields";
import { Widget } from "./widget";
import { demoWidgetResult } from "./demo-widget-data";
import styles from "./designer.module.css";

type Props = {
  initial: DashboardWidget;
  settings: DashboardConfig["settings"];
  editing?: boolean;
  onConfirm: (widget: DashboardWidget) => void;
  onClose: () => void;
};

export function ComponentDialog({ initial, settings, editing, onConfirm, onClose }: Props) {
  const mm = useTranslation().lang === "mm";
  const [widget, setWidget] = useState(initial);
  const config: DashboardConfig = { schemaVersion: 1, name: "Preview", description: "", settings, widgets: [widget] };
  const validation = dashboardConfigSchema.safeParse(config);
  const result = demoWidgetResult(widget);
  const title = editing ? (mm ? "အစိတ်အပိုင်း ပြင်ရန်" : "Edit Component") : (mm ? "အစိတ်အပိုင်း ထည့်ရန်" : "Add Component");

  return <Modal opened centered size={1100} onClose={onClose} title={title}
    classNames={{ content: styles.dialog, title: styles.dialogTitle }}>
    <div className={styles.componentPanes}>
      <Stack gap="sm" className={styles.componentFields}>
        <ComponentFields widget={widget} onChange={setWidget} />
      </Stack>
      <section className={styles.preview} aria-label="Component preview">
        <Group justify="space-between" wrap="nowrap" mb="sm">
          <Text size="sm" fw={600}>{mm ? "အစမ်းမြင်ကွင်း" : "Preview"}</Text>
          <Text size="xs" c="dimmed">{mm ? "နမူနာဒေတာ" : "Sample data"}</Text>
        </Group>
        <Stack gap="sm" className={styles.previewCard}>
          <Text fw={600}>{widget.title.trim() || (mm ? "ခေါင်းစဉ်" : "Widget title")}</Text>
          {!validation.success ? <Text role="alert" size="sm" c="red">
            {!widget.title.trim() ? (mm ? "ခေါင်းစဉ် ထည့်ပါ။" : "Enter a widget title.") : validation.error.issues[0]?.message}
          </Text> : widget.type === "text" && !widget.text ? <Text size="sm" c="dimmed">{mm ? "စာသား ထည့်ပါ။" : "Enter text to preview it here."}</Text>
            : <Widget widget={widget} result={result} currency="" />}
        </Stack>
      </section>
    </div>
    <Group justify="end" gap="xs" className={styles.componentActions}>
      <Button variant="default" onClick={onClose}>{mm ? "မလုပ်တော့ပါ" : "Cancel"}</Button>
      <Button className={styles.primary} disabled={!validation.success} onClick={() => {
        if (validation.success) onConfirm(validation.data.widgets[0]);
      }}>{editing ? (mm ? "အသုံးပြုရန်" : "Apply") : (mm ? "ထည့်ရန်" : "Add")}</Button>
    </Group>
  </Modal>;
}
