"use client";

import Link from "next/link";
import { useCanCreateInvoice } from "@/components/dashboard/invoice-creation-access";
import { ActionIcon, Anchor, Badge, Button, Divider, Group, Paper, ScrollArea, SimpleGrid, Stack, Table, Text, ThemeIcon } from "@mantine/core";
import { IconEdit, IconExternalLink, IconFileInvoice, IconTools, IconUser, IconUserPlus, IconView360, IconX, IconMessageExclamation, IconPlus } from "@tabler/icons-react";
import type { Panorama, SceneUnit } from "./types";
import { useStatusColors } from "./status-colors";

const BILL_LINK: Record<string, string> = {
  invoice: "/dashboard/billing/invoice",
  "maintenance-fee": "/dashboard/billing/maintenance",
  "utility-bill": "/dashboard/billing/utilities",
};

const L = {
  en: {
    residents: "Residents", noResidents: "No residents", unpaid: "Unpaid bills", noUnpaid: "No unpaid bills", total: "Total due",
    maintenance: "Open maintenance", noMaintenance: "No open requests", complaints: "Open complaints", tours: "360° photos",
    details: "Unit details", newRequest: "Maintenance", newInvoice: "Invoice", floor: "Floor",
    addResident: "Add resident", editUnit: "Edit status",
  },
  mm: {
    residents: "နေထိုင်သူများ", noResidents: "နေထိုင်သူ မရှိပါ", unpaid: "မပေးရသေးသော ငွေတောင်းခံလွှာများ", noUnpaid: "ပေးရန် ကျန်ငွေ မရှိပါ", total: "စုစုပေါင်း ကျန်ငွေ",
    maintenance: "ပြင်ဆင်ရန် တောင်းဆိုချက်များ", noMaintenance: "ဖွင့်ထားသော တောင်းဆိုချက် မရှိပါ", complaints: "တိုင်ကြားချက်များ", tours: "360° ဓာတ်ပုံများ",
    details: "အခန်းအသေးစိတ်", newRequest: "ပြင်ဆင်ရန်", newInvoice: "ငွေတောင်းခံလွှာ", floor: "အထပ်",
    addResident: "နေထိုင်သူ ထည့်", editUnit: "Status ပြင်",
  },
};

export function UnitPanel({
  unit,
  floorName,
  lang,
  onClose,
  onOpenPanorama,
  onCreate,
  onEditUnit,
}: {
  unit: SceneUnit;
  floorName: string;
  lang: "en" | "mm";
  onClose: () => void;
  onOpenPanorama: (p: Panorama) => void;
  onCreate: (resource: "maintenance-requests" | "invoices" | "residents", unitId: string) => void;
  onEditUnit: (unitId: string) => void;
}) {
  const t = L[lang];
  const canCreate = useCanCreateInvoice();
  const { color: statusColor } = useStatusColors();
  return (
    <Paper radius={0} p={0} style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column" }}>
      <Group justify="space-between" align="flex-start" p="md" wrap="nowrap" style={{ borderBottom: "1px solid var(--mantine-color-gray-3)" }}>
        <Group gap="sm" wrap="nowrap" miw={0}>
          <ThemeIcon size="lg" radius="md" color={statusColor(unit.status)}>
            <Text fw={800} size="xs">{unit.unitNumber.slice(-3)}</Text>
          </ThemeIcon>
          <Stack gap={2} miw={0}>
            <Group gap={6}>
              <Text fw={800}>{unit.unitNumber}</Text>
              <Badge size="sm" color={statusColor(unit.status)} variant="light">{unit.status}</Badge>
            </Group>
            <Text size="xs" c="dimmed">{t.floor}: {floorName} · {unit.type}{unit.size ? ` · ${unit.size} sqft` : ""}</Text>
          </Stack>
        </Group>
        <ActionIcon variant="subtle" color="gray" onClick={onClose} aria-label="Close"><IconX size={16} /></ActionIcon>
      </Group>

      <ScrollArea style={{ flex: 1 }} type="auto">
        <Stack gap="md" p="md">
          <Section icon={<IconUser size={14} />} title={t.residents} count={unit.residents.length}>
            {unit.residents.length === 0 ? <Empty text={t.noResidents} /> : unit.residents.map((r) => (
              <Group key={r.id} justify="space-between" wrap="nowrap">
                <Stack gap={0}>
                  <Anchor component={Link} href={`/dashboard/residents/directory/${r.id}`} size="sm" fw={600}>{r.name}</Anchor>
                  <Text size="xs" c="dimmed">{r.phone}</Text>
                </Stack>
                <Badge size="xs" variant="outline">{r.type}</Badge>
              </Group>
            ))}
          </Section>

          <Section icon={<IconFileInvoice size={14} />} title={t.unpaid} count={unit.bills.length} color={unit.flags.overdue ? "red" : unit.bills.length ? "yellow" : "gray"}>
            {unit.bills.length === 0 ? <Empty text={t.noUnpaid} /> : (
              <>
                <Table fz="xs" verticalSpacing={4} withRowBorders={false}>
                  <Table.Tbody>
                    {unit.bills.map((b) => (
                      <Table.Tr key={`${b.kind}-${b.id}`}>
                        <Table.Td>
                          <Anchor component={Link} href={`${BILL_LINK[b.kind]}/${b.id}`} size="xs" fw={600}>{b.code}</Anchor>
                          <Text size="xs" c="dimmed">{b.label} · due {b.dueDate}</Text>
                        </Table.Td>
                        <Table.Td ta="right">
                          <Text size="xs" fw={700}>{b.amount}</Text>
                          <Badge size="xs" color={b.overdue ? "red" : "yellow"} variant="light">{b.status}</Badge>
                        </Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
                <Group justify="space-between" mt={4}>
                  <Text size="sm" fw={600}>{t.total}</Text>
                  <Text size="sm" fw={800} c={unit.flags.overdue ? "red" : "dark"}>{unit.totalDue}</Text>
                </Group>
              </>
            )}
          </Section>

          <Section icon={<IconTools size={14} />} title={t.maintenance} count={unit.maintenance.length} color={unit.flags.urgent ? "red" : unit.maintenance.length ? "orange" : "gray"}>
            {unit.maintenance.length === 0 ? <Empty text={t.noMaintenance} /> : unit.maintenance.map((m) => (
              <Group key={m.id} justify="space-between" wrap="nowrap">
                <Stack gap={0}>
                  <Anchor component={Link} href={`/dashboard/maintenance/${m.id}`} size="xs" fw={600}>{m.code} · {m.category}</Anchor>
                  <Text size="xs" c="dimmed">{m.date} · {m.technician}</Text>
                </Stack>
                <Stack gap={2} align="flex-end">
                  <Badge size="xs" color={m.priority === "High" || m.priority === "Urgent" ? "red" : "orange"} variant="light">{m.priority}</Badge>
                  <Text size="xs" c="dimmed">{m.status}</Text>
                </Stack>
              </Group>
            ))}
          </Section>

          {unit.complaints.length > 0 && (
            <Section icon={<IconMessageExclamation size={14} />} title={t.complaints} count={unit.complaints.length} color="grape">
              {unit.complaints.map((c) => (
                <Group key={c.id} justify="space-between" wrap="nowrap">
                  <Anchor component={Link} href={`/dashboard/maintenance/complaints/${c.id}`} size="xs" fw={600}>{c.code} · {c.subject}</Anchor>
                  <Text size="xs" c="dimmed">{c.status}</Text>
                </Group>
              ))}
            </Section>
          )}

          {unit.panoramas.length > 0 && (
            <Section icon={<IconView360 size={14} />} title={t.tours} count={unit.panoramas.length} color="teal">
              <Group gap="xs">
                {unit.panoramas.map((p) => (
                  <Button key={p.id} size="xs" variant="light" color="teal" leftSection={<IconView360 size={14} />} onClick={() => onOpenPanorama(p)}>
                    {p.title}
                  </Button>
                ))}
              </Group>
            </Section>
          )}
        </Stack>
      </ScrollArea>

      <Stack gap="xs" p="md" style={{ borderTop: "1px solid var(--mantine-color-gray-3)" }}>
        <Button component={Link} href={`/dashboard/units/${unit.id}`} color="apex" leftSection={<IconExternalLink size={16} />} fullWidth>
          {t.details}
        </Button>
        <SimpleGrid cols={2} spacing="xs">
          <Button data-page-action="create" data-action-resource="residents" size="xs" variant="light" color="teal" leftSection={<IconUserPlus size={14} />} onClick={() => onCreate("residents", unit.id)}>{t.addResident}</Button>
          <Button data-page-action="edit" size="xs" variant="light" color="gray" leftSection={<IconEdit size={14} />} onClick={() => onEditUnit(unit.id)}>{t.editUnit}</Button>
          <Button data-page-action="create" data-action-resource="maintenance-requests" size="xs" variant="light" color="orange" leftSection={<IconPlus size={14} />} onClick={() => onCreate("maintenance-requests", unit.id)}>{t.newRequest}</Button>
          {canCreate && <Button data-page-action="create" data-action-resource="invoices" size="xs" variant="light" leftSection={<IconPlus size={14} />} onClick={() => onCreate("invoices", unit.id)}>{t.newInvoice}</Button>}
        </SimpleGrid>
      </Stack>
    </Paper>
  );
}

function Section({ icon, title, count, color = "blue", children }: { icon: React.ReactNode; title: string; count: number; color?: string; children: React.ReactNode }) {
  return (
    <Stack gap={6}>
      <Group gap={6}>
        <ThemeIcon size="sm" variant="light" color={color}>{icon}</ThemeIcon>
        <Text size="sm" fw={700}>{title}</Text>
        <Badge size="xs" color={color} variant="filled" circle>{count}</Badge>
      </Group>
      <Divider />
      {children}
    </Stack>
  );
}

const Empty = ({ text }: { text: string }) => <Text size="xs" c="dimmed">{text}</Text>;
