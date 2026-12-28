"use client";

import { Badge, Button, Group, Modal, SimpleGrid, Stack, Text } from "@mantine/core";
import { IconEdit } from "@tabler/icons-react";
import type { ResourceRow } from "@/lib/client/use-resource";
import { AdminModal } from "@/components/admin-ui/admin-modal";
import { isAmenityBookingResource } from "@/lib/amenity-calendar";
import { BookingStatusBadge } from "./booking-status";

/** Keys that are internal or only used for styling the list */
export const HIDDEN = new Set(["id", "_raw", "color", "icon", "fromApp"]);
const LONG = /message|description|content|note|remark|comment|purpose|address|reason/i;

export const label = (key: string) =>
  key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/^./, (c) => c.toUpperCase());

export function renderValue(value: unknown) {
  if (value == null || value === "") return "-";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) {
    if (value.length === 0) return "-";
    return value
      .map((v) => (v && typeof v === "object" ? Object.values(v as Record<string, unknown>).filter((x) => x != null && x !== "").join(" · ") : String(v)))
      .join("\n");
  }
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

/**
 * Read-only details of a list row (the same fields the list page shows), opened from a
 * row's "View" (eye) button. Works for every resource without a dedicated detail page.
 */
export function RecordViewModal({ resource, row, onClose, onEdit, visitorStyled = false }: { resource: string; row: ResourceRow | null; onClose: () => void; onEdit?: (row: ResourceRow) => void; visitorStyled?: boolean }) {
  const booking = isAmenityBookingResource(resource);
  const entries = row ? Object.entries(row).filter(([k, v]) => !HIDDEN.has(k) && typeof v !== "function") : [];
  const short = entries.filter(([k, v]) => !LONG.test(k) && !Array.isArray(v));
  const long = entries.filter(([k, v]) => LONG.test(k) || Array.isArray(v));
  const title = row ? [row.code, row.title ?? row.name ?? row.subject].filter(Boolean).join(" · ") : "";

  const content = (
    <>
      {row && (
        <Stack gap="md">
          <SimpleGrid cols={{ base: 1, xs: 2 }} spacing="sm" verticalSpacing="sm">
            {short.map(([k, v]) => (
              <div key={k}>
                <Text size="xs" c="dimmed">{label(k)}</Text>
                {k === "status" ? (
                  booking ? <BookingStatusBadge status={renderValue(v)} /> : <Badge variant="light">{renderValue(v)}</Badge>
                ) : (
                  <Text size="sm" style={{ overflowWrap: "anywhere" }}>{renderValue(v)}</Text>
                )}
              </div>
            ))}
          </SimpleGrid>
          {long.map(([k, v]) => (
            <div key={k}>
              <Text size="xs" c="dimmed">{label(k)}</Text>
              <Text size="sm" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{renderValue(v)}</Text>
            </div>
          ))}
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>Close</Button>
            {onEdit && (
              <Button data-page-action="edit" color="apex" leftSection={<IconEdit size={16} />} onClick={() => { onEdit(row); onClose(); }}>
                Edit
              </Button>
            )}
          </Group>
        </Stack>
      )}
    </>
  );
  if (visitorStyled) return <AdminModal opened={!!row} onClose={onClose} title={title || "Details"} size="lg">{content}</AdminModal>;
  return <Modal opened={!!row} onClose={onClose} title={<Text fw={700}>{title || "Details"}</Text>} centered size="lg">{content}</Modal>;
}
