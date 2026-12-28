"use client";

import { BookingAmountModal } from "@/components/crud/booking-amount-modal";
import { IconPencil } from "@tabler/icons-react";
import { useState } from "react";
import { Button, Stack, Title } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ResourceListPanel } from "@/components/crud/resource-list-panel";
import { ResponsiveDataTable } from "@/components/admin-ui/responsive-data-table";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { api } from "@/lib/client/api";

type PriceRow = {
  id: string; name: string; source: string; code: string; bookingPrice: string | null; updatedAt: string | null;
};
const endpoint = "/api/master-setting/booking-prices";
const queryKey = ["booking-prices"];

export default function BookingPricesPage() {
  const client = useQueryClient();
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<PriceRow | null>(null);
  const [price, setPrice] = useState<number | string>("");
  const { data, error, isLoading } = useQuery({
    queryKey, queryFn: () => api<{ rows: PriceRow[]; currency: string }>(endpoint),
  });
  const save = useMutation({
    mutationFn: ({ id, source, updatedAt }: PriceRow) => api(endpoint, {
      method: "PATCH", json: { id, source, updatedAt, price: price === "" ? null : price },
    }),
    onSuccess: () => {
      setEditing(null);
      notifications.show({ color: "green", message: "Booking price saved" });
    },
    onSettled: () => client.invalidateQueries({ queryKey }),
  });
  const rows = data?.rows.filter(row =>
    [row.code, row.name, row.source].some(v => v.toLowerCase().includes(search.trim().toLowerCase()))
  ) ?? [];
  const close = () => { if (!save.isPending) setEditing(null); };
  return <Stack gap="xl">
    <VisitorBreadcrumb items={[{ label: "Master Setting", href: "/dashboard/overview/master-setting" }, { label: "Booking Prices" }]} />
    <Title order={2}>Booking Prices</Title>
    <ResourceListPanel title="Booking Prices" subtitle="Hourly rates apply to new approvals. Partial hours are charged proportionally."
      search={search} onSearchChange={setSearch} showFilters={false}
      exportSource={{ rows: rows.map(row => ({ ...row, hourlyRate: row.bookingPrice })), columns: ["name", "code", "source", "hourlyRate"] }}>
      <ResponsiveDataTable label="Booking Prices" rows={rows} rowKey={row => row.source + row.id}
        message={error?.message ?? (isLoading ? "Loading prices..." : !rows.length ? "No facilities found." : undefined)}
        columns={[
          { key: "name", label: "Name", render: row => row.name },
          { key: "code", label: "Code", render: row => row.code },
          { key: "source", label: "Source", render: row => row.source },
          { key: "price", label: "Price per hour (" + (data?.currency ?? "") + ")", render: row =>
            row.bookingPrice === null ? "Not set" : Number(row.bookingPrice).toLocaleString("en-US", { minimumFractionDigits: 2 }) },
          { key: "actions", label: "Actions", align: "right", render: row =>
            <Button data-page-action="edit" size="xs" variant="light" color="apex" leftSection={<IconPencil size={14} />} onClick={() => {
              save.reset();
              setEditing(row);
              setPrice(row.bookingPrice === null ? "" : Number(row.bookingPrice));
            }}>{row.bookingPrice === null ? "Set price" : "Edit price"}</Button> },
        ]} />
    </ResourceListPanel>
    <BookingAmountModal title="Hourly booking rate" subtitle={editing ? editing.name + " · " + editing.code : undefined}
      label={"Price per hour (" + data?.currency + ")"} saveLabel="Save rate"
      description={editing?.bookingPrice == null ? "Enter 0 for free bookings." : "Enter 0 for free bookings. Leave blank to remove the price."}
      value={price} onChange={setPrice} allowRemove={editing?.bookingPrice != null}
      onClose={close} onSave={() => editing && save.mutate(editing)} pending={save.isPending} error={save.error?.message} />
  </Stack>;
}
