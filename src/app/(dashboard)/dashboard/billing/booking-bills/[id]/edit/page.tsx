"use client";

import { RecordLoadPanel } from "@/components/crud/record-load-panel";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useState } from "react";
import { Button, Group, NumberInput, Stack, Text } from "@mantine/core";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SectionCard } from "@/components/ui/section-card";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { api } from "@/lib/client/api";
import type { BookingBill } from "../../page";

const list = "/dashboard/billing/booking-bills";
const endpoint = "/api/billing/booking-bills";
export default function EditAmountPage(props: { params: Promise<{ id: string }> }) {
  const params = use(props.params);
  const result = useQuery({ queryKey: ["booking-bills", params.id], queryFn: () =>
    api<{ rows: BookingBill[]; currency: string }>(endpoint + "?id=" + encodeURIComponent(params.id)) });
  const row = result.data?.rows[0];
  if (!row) return result.isLoading ? <p role="status">Loading…</p> : <RecordLoadPanel label="Booking Bill" list={list} error={result.error} retry={() => void result.refetch()} />;
  if (row.invoice) return <Stack><Text>This booking amount is unavailable for editing.</Text><Link href={list}>Back to Booking Bills</Link></Stack>;
  return <AmountForm key={row.id} row={row} currency={result.data!.currency} />;
}

function AmountForm({ row, currency }: { row: BookingBill; currency: string }) {
  const [original] = useState(row);
  const [amount, setAmount] = useState<number | string>(original.value ?? "");
  const client = useQueryClient();
  const router = useRouter();
  const save = useMutation({
    mutationFn: () => api(endpoint, { method: "PATCH", json: { id: original.id, updatedAt: original.updatedAt, amount } }),
    onSuccess: async () => { await client.invalidateQueries(); router.push(list); },
  });
  return <Stack><VisitorBreadcrumb items={[{ label: "Booking Bills", href: list }, { label: "Edit amount" }]} />
    <SectionCard title={"Edit booking amount · " + original.code}>
      <form onSubmit={event => { event.preventDefault(); if (typeof amount === "number" && !save.isPending) save.mutate(); }}>
        <Stack><NumberInput required label={`Total amount (${currency})`} description={original.resident + " · Unit " + original.unit}
          value={amount} onChange={setAmount} allowNegative={false} min={0} max={999999999999.99} decimalScale={2} thousandSeparator="," />
          {save.error && <Text role="alert" c="red">{save.error.message}</Text>}
          <Group justify="flex-end"><Button component={Link} href={list} variant="default" disabled={save.isPending}>Cancel</Button>
            <Button data-page-action="edit" type="submit" disabled={typeof amount !== "number"} loading={save.isPending}>Save amount</Button></Group>
        </Stack>
      </form>
    </SectionCard>
  </Stack>;
}
