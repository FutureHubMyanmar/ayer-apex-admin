"use client";

import Link from "next/link";
import { useQueries } from "@tanstack/react-query";
import { Badge, Button, Group, Indicator, Menu, Text } from "@mantine/core";
import { IconBell } from "@tabler/icons-react";
import { api } from "@/lib/client/api";

/** Things waiting for the office, each linking to the page where it is handled */
const WAITING = [
  { resource: "payments", label: "Payments to confirm", href: "/dashboard/billing/payments" },
  { resource: "maintenance-requests", label: "New maintenance requests", href: "/dashboard/maintenance" },
  { resource: "complaints", label: "New complaints", href: "/dashboard/maintenance/complaints" },
  { resource: "visitor-approvals", label: "Visitor approvals", href: "/dashboard/visitors/approval" },
  { resource: "move-requests", label: "Move-in / move-out requests", href: "/dashboard/residents/move-in-out" },
  { resource: "gym-bookings", label: "Gym bookings", href: "/dashboard/amenities/gym" },
  { resource: "pool-bookings", label: "Pool bookings", href: "/dashboard/amenities/pool" },
  { resource: "meeting-bookings", label: "Meeting room bookings", href: "/dashboard/amenities/meeting" },
  { resource: "event-bookings", label: "Event hall bookings", href: "/dashboard/amenities/event" },
];

/** Header bell: counts of Pending items across the system, refreshed every minute. */
export function NotificationBell() {
  const results = useQueries({
    queries: WAITING.map((w) => ({
      queryKey: [w.resource, "list", { status: "Pending" }],
      queryFn: () => api<unknown[]>(`/api/resources/${w.resource}?status=Pending`),
      refetchInterval: 60_000,
    })),
  });
  const items = WAITING.map((w, i) => ({ ...w, count: results[i].data?.length ?? 0 })).filter((w) => w.count > 0);
  const total = items.reduce((s, w) => s + w.count, 0);

  return (
    <Menu shadow="md" width={280} position="bottom-end">
      <Menu.Target>
        <Button variant="subtle" color="black" p={4} radius="md" aria-label="Notifications">
          <Indicator disabled={total === 0} label={total > 99 ? "99+" : total} size={16} color="red" offset={2}>
            <IconBell size={22} />
          </Indicator>
        </Button>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Label>Waiting for action</Menu.Label>
        {items.length === 0 ? (
          <Text size="sm" c="dimmed" px="sm" py="xs">Nothing pending. All caught up!</Text>
        ) : (
          items.map((w) => (
            <Menu.Item key={w.resource} component={Link} href={w.href}>
              <Group justify="space-between" wrap="nowrap">
                <Text size="sm">{w.label}</Text>
                <Badge size="sm" color="red" variant="light">{w.count}</Badge>
              </Group>
            </Menu.Item>
          ))
        )}
      </Menu.Dropdown>
    </Menu>
  );
}
