"use client";

import Link from "next/link";
import { endpoint, list, queryKey, type PriceRow } from "./booking-prices";

import { IconPencil } from "@tabler/icons-react";
import { useState } from "react";
import { Button, Stack, Title } from "@mantine/core";
import { useQuery } from "@tanstack/react-query";
import { ResourceListPanel } from "@/components/crud/resource-list-panel";
import { ResponsiveDataTable } from "@/components/admin-ui/responsive-data-table";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { api } from "@/lib/client/api";

export default function BookingPricesPage() {
  const [search, setSearch] = useState("");
  const { data, error, isLoading } = useQuery({
    queryKey, queryFn: () => api<{ rows: PriceRow[]; currency: string }>(endpoint),
  });
  const rows = data?.rows.filter(row =>
    [row.code, row.name, row.source].some(v => v.toLowerCase().includes(search.trim().toLowerCase()))
  ) ?? [];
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
          { key: "customFields", label: "Custom fields", render: row => row.bookingCustomFields.join(", ") || "–" },
          { key: "actions", label: "Actions", align: "right", render: row =>
            <Button data-page-action="edit" size="xs" variant="light" color="apex" leftSection={<IconPencil size={14} />} component={Link} href={list + "/edit?" + new URLSearchParams({ id: row.id, source: row.source })}>{row.bookingPrice === null ? "Set price" : "Edit price"}</Button> },
        ]} />
    </ResourceListPanel>
  </Stack>;
}
