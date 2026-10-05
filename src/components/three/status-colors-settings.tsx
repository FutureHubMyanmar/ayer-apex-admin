"use client";

import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Box, Button, ColorInput, Group, Paper, SimpleGrid, Stack, Text, Title } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconDeviceFloppy, IconRefresh } from "@tabler/icons-react";
import { api } from "@/lib/client/api";
import { STATUS_COLORS } from "./types";
import { STATUS_COLORS_KEY, useStatusColors } from "./status-colors";

const SWATCHES = ["#1c7ed6", "#014F86", "#2f9e44", "#37b24d", "#f08c00", "#fd7e14", "#e03131", "#ae3ec9", "#7048e8", "#0ca678", "#868e96", "#fab005"];

/** Settings card for the unit status colours used by the 3D views and dashboard. */
export function StatusColorsSettings() {
  const qc = useQueryClient();
  const { colors } = useStatusColors();
  const [draft, setDraft] = useState(colors);
  const [saving, setSaving] = useState(false);
  useEffect(() => setDraft(colors), [colors]);

  const dirty = Object.keys(STATUS_COLORS).some((k) => draft[k] !== colors[k]);
  const valid = Object.keys(STATUS_COLORS).every((k) => /^#[0-9a-f]{6}$/i.test(draft[k] ?? ""));

  const save = async (value: Record<string, string>) => {
    setSaving(true);
    try {
      await api("/api/settings/unit-status-colors", { method: "PUT", json: value });
      await qc.invalidateQueries({ queryKey: STATUS_COLORS_KEY });
      notifications.show({ color: "green", title: "Saved", message: "Unit status colours updated" });
    } catch (e) {
      notifications.show({ color: "red", title: "Error", message: (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Paper p="lg" radius="md" withBorder shadow="sm" id="status-colors">
      <Stack gap="lg">
        <Box>
          <Title order={4}>Unit Status Colours</Title>
          <Text size="sm" c="dimmed">Colours used for each unit status in the 3D View, Layout Editor and Dashboard.</Text>
        </Box>
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
          {Object.keys(STATUS_COLORS).map((status) => (
            <ColorInput
              key={status}
              label={status}
              format="hex"
              swatches={SWATCHES}
              swatchesPerRow={6}
              value={draft[status] ?? ""}
              onChange={(v) => setDraft((d) => ({ ...d, [status]: v }))}
            />
          ))}
        </SimpleGrid>
        <Group gap="xs">
          {Object.keys(STATUS_COLORS).map((status) => (
            <Group key={status} gap={6} px="sm" py={4} style={{ borderRadius: 6, background: draft[status], color: "white" }}>
              <Text size="xs" fw={700}>{status}</Text>
            </Group>
          ))}
        </Group>
        <Group gap="xs">
          <Button color="#014F86" leftSection={<IconDeviceFloppy size={16} />} disabled={!dirty || !valid} loading={saving} onClick={() => save(draft)}>
            Save colours
          </Button>
          <Button variant="subtle" color="gray" leftSection={<IconRefresh size={16} />} onClick={() => save({ ...STATUS_COLORS })} disabled={saving}>
            Reset to defaults
          </Button>
        </Group>
      </Stack>
    </Paper>
  );
}
