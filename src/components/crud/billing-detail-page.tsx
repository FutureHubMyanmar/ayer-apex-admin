"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Badge, Box, Button, Grid, Group, Paper, SimpleGrid, Stack, Table, Text, Title } from "@mantine/core";
import { IconArrowLeft } from "@tabler/icons-react";
import { useResourceItem } from "@/lib/client/use-resource";
import { DetailLoader } from "@/components/crud/detail-loader";
import { BillingActions } from "@/components/crud/billing-actions";

type Config = {
  resource: string; section: string; title: string; href: string; idLabel: string;
  fields: [string, string][]; highlights: [string, string][]; summary: [string, string][];
};

const configs: Record<string, Config> = {
  payments: { resource: "payments", section: "Payment Records", title: "Payment details", href: "/dashboard/billing/payments", idLabel: "Payment ID", fields: [["Bill", "invoiceId"], ["Bill type", "billType"], ["Resident", "resident"], ["Unit", "unit"], ["Payment method", "method"], ["Transaction ID", "reference"], ["Date", "date"], ["Note", "note"]], highlights: [["Payment method", "method"], ["Total amount", "amount"], ["Date", "date"]], summary: [["Bill type", "billType"], ["Transaction ID", "reference"]] },
  "late-fees": { resource: "late-fees", section: "Late Fees / Penalties", title: "Late fee details", href: "/dashboard/billing/late-fees", idLabel: "Late fee ID", fields: [["Original invoice", "originalInvoice"], ["Unit", "unit"], ["Resident", "resident"], ["Days late", "daysLate"], ["Date", "date"]], highlights: [["Original invoice", "originalInvoice"], ["Total amount", "amount"], ["Days late", "daysLate"]], summary: [["Original invoice", "originalInvoice"], ["Days late", "daysLate"]] },
  maintenance: { resource: "maintenance-fees", section: "Monthly Maintenance Fees", title: "Maintenance fee details", href: "/dashboard/billing/maintenance", idLabel: "Maintenance fee ID", fields: [["Unit", "unit"], ["Resident", "resident"], ["Month", "month"], ["Issue date", "date"], ["Due date", "dueDate"]], highlights: [["Month", "month"], ["Total amount", "amount"], ["Due date", "dueDate"]], summary: [["Month", "month"], ["Due date", "dueDate"]] },
  expenses: { resource: "expenses", section: "Expenses", title: "Expense details", href: "/dashboard/billing/expenses", idLabel: "Expense ID", fields: [["Category", "category"], ["Description", "description"], ["Vendor", "vendor"], ["Date", "date"]], highlights: [["Category", "category"], ["Total amount", "amount"], ["Date", "date"]], summary: [["Category", "category"], ["Vendor", "vendor"]] },
  invoice: { resource: "invoices", section: "Invoices", title: "Invoice details", href: "/dashboard/billing/invoice", idLabel: "Invoice ID", fields: [["Unit", "unit"], ["Resident", "resident"], ["Issue date", "date"], ["Due date", "dueDate"], ["Note", "note"]], highlights: [["Resident", "resident"], ["Total amount", "amount"], ["Due date", "dueDate"]], summary: [["Paid", "paid"], ["Balance", "balance"]] },
};

const value = (v: unknown) => v == null || v === "" ? "—" : String(v);
function DashedLine() {
  return <Box aria-hidden="true" w="100%" h={1} style={{ flexShrink: 0, backgroundImage: "repeating-linear-gradient(to right, #ced4da 0 7px, transparent 7px 11px)" }} />;
}

export function BillingDetailPage({ kind }: { kind: keyof typeof configs }) {
  const config = configs[kind];
  const { id } = useParams<{ id: string }>();
  const { data: item, isLoading } = useResourceItem(config.resource, id);
  const autoPrint = useSearchParams().get("print");
  useEffect(() => {
    if (kind !== "invoice" || !item || !autoPrint) return;
    const timer = window.setTimeout(() => window.print(), 300);
    return () => window.clearTimeout(timer);
  }, [kind, item, autoPrint]);
  const status = String(item?.status ?? "");
  const statusColor = ["paid", "completed", "approved"].includes(status.toLowerCase()) ? "green" : ["overdue", "failed", "rejected"].includes(status.toLowerCase()) ? "red" : ["unpaid", "pending"].includes(status.toLowerCase()) ? "orange" : "gray";

  return <Stack gap="lg" p={{ base: "sm", sm: "md" }} maw={1000} mx="auto">
    <Group justify="space-between" align="flex-start">
      <Stack gap={4}><Text size="xs" fw={700} c="dimmed" tt="uppercase" lts={1}>{config.section}</Text><Title order={3} fw={600} c="#123b59">{config.title}</Title></Stack>
      <Button component={Link} href={config.href} variant="subtle" color="gray" leftSection={<IconArrowLeft size={16} />} px={0}>Back to {config.section}</Button>
    </Group>
    {isLoading ? <DetailLoader /> : !item ? <Paper p="xl" withBorder><Text c="dimmed">Record not found.</Text></Paper> : <Stack gap="md">
      <Paper radius="md" withBorder style={{ overflow: "hidden" }}>
        <Group justify="space-between" align="flex-start" p="xl" gap="md"><Stack gap={4}><Text size="xs" fw={600} c="dimmed" tt="uppercase" lts={0.7}>{config.idLabel}</Text><Text size="md" fw={600} c="#123b59">{value(item.code)}</Text></Stack><Badge size="md" variant="light" color={statusColor}>{status || "Unknown"}</Badge></Group>
        <Box mx="xl"><DashedLine /></Box>
        <SimpleGrid cols={{ base: 1, sm: 3 }} spacing={0}>{config.highlights.map(([label, key]) => <Box p="xl" key={key}><Text size="sm" c="dimmed">{label}</Text><Text size="md" fw={500} c="#123b59" mt="xs">{value(item[key])}</Text></Box>)}</SimpleGrid>
      </Paper>
      <Grid gutter="md">
        <Grid.Col span={{ base: 12, md: 7 }}><Paper radius="md" withBorder h="100%"><Stack p="xl" gap="lg"><Text size="md" fw={600} c="#123b59">{config.title.replace("details", "information")}</Text><DashedLine /><SimpleGrid cols={{ base: 1, sm: 2 }} spacing="xl" verticalSpacing="xl">{config.fields.map(([label, key]) => <div key={key}><Text size="sm" c="dimmed">{label}</Text><Text size="sm" fw={500} c="#253b4a" mt={5}>{value(item[key])}</Text></div>)}</SimpleGrid></Stack></Paper></Grid.Col>
        <Grid.Col span={{ base: 12, md: 5 }}><Paper radius="md" withBorder h="100%" p="xl"><Stack gap="lg"><Text size="md" fw={600} c="#123b59">Billing summary</Text><DashedLine />{config.summary.map(([label, key]) => <Group justify="space-between" key={key}><Text size="sm" c="dimmed">{label}</Text><Text size="sm" fw={500} c="#123b59">{value(item[key])}</Text></Group>)}<DashedLine /><Group justify="space-between"><Text size="sm" fw={600} c="#123b59">Total amount</Text><Text size="sm" fw={600} c="#123b59">{value(item.amount)}</Text></Group><BillingActions resource={config.resource} id={id} item={item} /></Stack></Paper></Grid.Col>
      </Grid>
      {kind === "invoice" && Array.isArray(item.items) && <Paper radius="md" withBorder p="xl"><Stack gap="lg"><Text size="md" fw={600} c="#123b59">Itemized breakdown</Text><DashedLine /><Table.ScrollContainer minWidth={500}><Table><Table.Thead><Table.Tr><Table.Th>Description</Table.Th><Table.Th>Qty</Table.Th><Table.Th>Price</Table.Th><Table.Th>Total</Table.Th></Table.Tr></Table.Thead><Table.Tbody>{item.items.map((row: { desc: string; qty: number; price: string; total: string }, index: number) => <Table.Tr key={index}><Table.Td>{row.desc}</Table.Td><Table.Td>{row.qty}</Table.Td><Table.Td>{row.price}</Table.Td><Table.Td>{row.total}</Table.Td></Table.Tr>)}</Table.Tbody></Table></Table.ScrollContainer></Stack></Paper>}
    </Stack>}
  </Stack>;
}
