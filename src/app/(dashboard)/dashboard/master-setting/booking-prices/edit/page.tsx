"use client";

import { RecordLoadPanel } from "@/components/crud/record-load-panel";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button, Group, NumberInput, Stack, Text, Title } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CustomColumnPicker } from "@/components/settings/custom-column-picker";
import { SectionCard } from "@/components/ui/section-card";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { api } from "@/lib/client/api";
import { endpoint, list, queryKey, type PriceRow } from "../booking-prices";

export default function EditBookingPrice() {
  const params = useSearchParams();
  const result = useQuery({ queryKey, queryFn: () => api<{ rows: PriceRow[]; currency: string }>(endpoint) });
  const row = result.data?.rows.find(item => item.id === params.get("id") && item.source === params.get("source"));
  if (!row) return result.isLoading ? <p role="status">Loading…</p> : <RecordLoadPanel label="Booking Price" list={list} error={result.error} retry={() => void result.refetch()} />;
  return <PriceForm key={row.source + row.id} row={row} currency={result.data!.currency} />;
}

function PriceForm({ row, currency }: { row: PriceRow; currency: string }) {
  const [original] = useState(row);
  const [price, setPrice] = useState<number | string>(original.bookingPrice === null ? "" : Number(original.bookingPrice));
  const [customFields, setFields] = useState(original.bookingCustomFields);
  const client = useQueryClient();
  const router = useRouter();
  const save = useMutation({
    mutationFn: () => api(endpoint, { method: "PATCH", json: { id: original.id, source: original.source,
      updatedAt: original.updatedAt, price: price === "" ? null : price, customFields } }),
    onSuccess: async () => {
      await client.invalidateQueries();
      notifications.show({ color: "green", message: "Booking price saved" });
      router.push(list);
    },
  });
  const allowBlank = original.bookingPrice !== null || customFields.length > 0 || original.bookingCustomFields.length > 0;
  return <Stack gap="xl">
    <VisitorBreadcrumb items={[{ label: "Booking Prices", href: list }, { label: original.name }]} />
    <Title order={2}>Edit booking price</Title>
    <SectionCard title={original.name + " · " + original.code}>
      <form onSubmit={event => { event.preventDefault(); if (!save.isPending) save.mutate(); }}>
        <Stack>
          <NumberInput label={`Price per hour (${currency})`} description="Enter 0 for free bookings. Leave blank to clear the rate."
            value={price} onChange={setPrice} required={!allowBlank} min={0} max={999999999999.99} decimalScale={2} allowNegative={false} thousandSeparator="," />
          <CustomColumnPicker value={customFields} onChange={setFields} />
          {save.error && <Text role="alert" c="red">{save.error.message}</Text>}
          <Group justify="flex-end"><Button component={Link} href={list} variant="default" disabled={save.isPending}>Cancel</Button>
            <Button type="submit" data-page-action="edit" loading={save.isPending} disabled={typeof price !== "number" && !(allowBlank && price === "")}>Save rate</Button></Group>
        </Stack>
      </form>
    </SectionCard>
  </Stack>;
}
