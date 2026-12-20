"use client";

import { notifications } from "@mantine/notifications";
import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ActionIcon, Badge, Group, Indicator, Menu, Text } from "@mantine/core";
import { IconBell, IconCheck, IconInfoCircle } from "@tabler/icons-react";
import { vipVisitor } from "@/lib/menu-dashboards";
import { api } from "@/lib/client/api";
import { VISITOR_INVITE_CREATED } from "@/lib/visitor-invite-notifications";

function webNotificationTitle(title: string) {
  return title === "VIP task completed" ? "Payment Completed" : title;
}

function showWebPush({ id, title, message, color, autoClose = 5000 }: {
  id: string;
  title: string;
  message: ReactNode;
  color: "green" | "orange" | "blue" | "#b0163f";
  autoClose?: number;
}) {
  notifications.show({
    id, title: webNotificationTitle(title), message, color, autoClose,
    position: "top-right", withCloseButton: true,
    icon: color === "green" ? <IconCheck size={18} /> :
      color === "blue" ? <IconInfoCircle size={18} /> : <IconBell size={18} />,
    styles: {
      root: { borderRadius: 10, boxShadow: "0 6px 24px rgba(0, 0, 0, 0.16)" },
      title: { fontWeight: 700, overflowWrap: "anywhere" },
      description: { overflowWrap: "anywhere" },
    },
  });
}

const parkingHref = (billId?: string) => "/dashboard/billing/parking-bills" + (billId ? "/" + encodeURIComponent(billId) : "");

const SERVICE_NOTIFICATION_TYPES = [
  "TASK_COMPLETED",
  "TASK_IN_PROGRESS",
  "REQUEST_COMPLETED_BY_RESIDENT",
  "REQUEST_REWORK_REQUESTED",
  "REQUEST_CANCELLED_BY_RESIDENT",
  "REQUEST_SUBMITTED",
  "BOOKING_REQUESTED",
  "BOOKING_UPDATED",
  "FEEDBACK_SUBMITTED",
  VISITOR_INVITE_CREATED,
  "VIP_REQUEST_ASSIGNED",
  "VIP_ARRIVAL",
  "VIP_IN_PROGRESS",
  "VIP_TASK_COMPLETED",
  "VIP_COMPLETED",
  "VIP_CANCELLED",
  "DELIVERY_ARRIVED",
  "DELIVERY_DELIVERED",
  "DELIVERY_RETURNED",
];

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
  { resource: "bbq-bookings", label: "BBQ bookings", href: "/dashboard/amenities/bbq" },
  { resource: "event-bookings", label: "Event hall bookings", href: "/dashboard/amenities/event" },
];

/** Header bell: counts of Pending items across the system, refreshed every minute. */
export function NotificationBell() {
  const queryClient = useQueryClient();
  const completionQuery = useQuery({
    queryKey: ["dashboard-service-notifications"],
    queryFn: () => api<{ id: string; userId: string; recentArrival: boolean; parkingId?: string; parkingBillId?: string; title: string; message: string; requestId: string | null; readAt: string | null; type: string }[]>("/api/notifications"),
    refetchInterval: 3000,
    retry: false,
  });
  const updates = (completionQuery.data ?? []).filter(item => SERVICE_NOTIFICATION_TYPES.includes(item.type));
  const unreadCount = updates.filter(item => !item.readAt).length;
  async function markRead(id: string) {
    try {
      await api("/api/notifications", { method: "PATCH", json: { id } });
      await queryClient.invalidateQueries({ queryKey: ["dashboard-service-notifications"] });
    } catch {
      notifications.show({ color: "red", message: "Could not mark the notification as read." });
    }
  }
  const seenCompletions = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!completionQuery.data) return;
    const current = new Set(completionQuery.data.map((item) => item.id));
    for (const item of completionQuery.data) {
      if (item.type === "VIP_ARRIVAL" || item.type === "VIP_REQUEST_ASSIGNED") {
        if (item.readAt || seenCompletions.current?.has(item.id)) continue;
        if (!seenCompletions.current && !item.recentArrival) continue;
        const key = "vip-popup:" + item.userId;
        const id = key + ":" + (item.requestId ?? item.id);
        try {
          const shown: string[] = JSON.parse(sessionStorage.getItem(key) ?? "[]");
          if (shown.includes(id)) continue;
          sessionStorage.setItem(key, JSON.stringify([id, ...shown.slice(0, 99)]));
        } catch { /* Storage may be disabled. Mantine still deduplicates visible IDs. */ }
        const href = item.parkingId ? parkingHref(item.parkingBillId) : item.requestId ? vipVisitor.href + "/" + encodeURIComponent(item.requestId) : vipVisitor.href;
        showWebPush({
          id, title: item.title, color: "#b0163f", autoClose: 15000,
          message: <Link href={href} style={{ color: "inherit", overflowWrap: "anywhere" }}
            onClick={() => {
              notifications.hide(id);
              void api("/api/notifications", { method: "PATCH", json: { id: item.id } })
                .then(() => queryClient.invalidateQueries({ queryKey: ["dashboard-service-notifications"] }));
            }}>{item.message}</Link>,
        });
        continue;
      }
      if (!seenCompletions.current) continue;
      if (SERVICE_NOTIFICATION_TYPES.includes(item.type) && !item.readAt && !seenCompletions.current.has(item.id)) {
        const color =
          item.type === "TASK_COMPLETED" ||
          item.type === "REQUEST_COMPLETED_BY_RESIDENT" ||
          item.type === "VIP_COMPLETED" ||
          item.type === "VIP_TASK_COMPLETED" ||
          item.type === "DELIVERY_DELIVERED"
            ? "green"
            : item.type === "REQUEST_CANCELLED_BY_RESIDENT" ||
              item.type === "REQUEST_REWORK_REQUESTED" ||
              item.type === "REQUEST_SUBMITTED" ||
              item.type === "BOOKING_REQUESTED" ||
              item.type === "FEEDBACK_SUBMITTED" ||
              item.type === "VIP_CANCELLED" ||
              item.type === "DELIVERY_ARRIVED" ||
              item.type === "DELIVERY_RETURNED"
              ? "orange"
              : "blue";
        // The pending request feed can report the same submission as the bell.
        const id = item.type === "REQUEST_SUBMITTED" && item.requestId
          ? "request:" + item.requestId : "update:" + item.id;
        showWebPush({ id, title: item.title, message: item.message, color });
      }
    }
    seenCompletions.current = current;
  }, [completionQuery.data, queryClient]);
  const { data: counts } = useQuery({
    queryKey: ["pending-counts"],
    queryFn: () => api<Record<string, number>>("/api/notifications/pending"),
    refetchInterval: 5_000,
  });
  const { data: requests } = useQuery({
    queryKey: ["maintenance-requests", "pending-alerts"],
    queryFn: () => api<{ id: string; code: string; category: string; unit: string; host?: string; requestDateTime?: string }[]>("/api/notifications/pending?requests=1"),
    refetchInterval: 2_000,
  });
  const seenRequests = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!requests) return;
    const current = new Set(requests.map((request) => request.id));
    if (seenRequests.current) {
      for (const request of requests) {
        if (!seenRequests.current.has(request.id)) {
          // VIP arrivals are toasted via completionQuery (VIP_REQUEST_ASSIGNED / VIP_ARRIVAL) to avoid duplicate alerts.
          if (request.category === "VIP-Visitor") continue;
          showWebPush({
            id: "request:" + request.id,
            title: "New maintenance request",
            message: `${request.code ?? "Request"} · ${request.category} · ${request.unit}`,
            color: "orange",
          });
        }
      }
    }
    seenRequests.current = current;
  }, [requests]);
  const items = WAITING.map(w => ({ ...w, count: w.resource === "maintenance-requests"
    ? requests?.length ?? 0 : counts?.[w.resource] ?? 0 })).filter(w => w.count > 0);
  const vipCount = requests?.filter(request => request.category === "VIP-Visitor").length ?? 0;
  if (vipCount) {
    const maintenance = items.findIndex(item => item.resource === "maintenance-requests");
    if (maintenance >= 0 && (items[maintenance].count -= vipCount) === 0) items.splice(maintenance, 1);
    items.push({ resource: "vip-visitor", label: "VIP visitors", href: vipVisitor.href, count: vipCount });
  }
  const total = items.reduce((s, w) => s + w.count, 0) + unreadCount;

  return (
    // The count sits outside the button so the button's rounded edge doesn't clip it
    <Indicator disabled={total === 0} label={total > 99 ? "99+" : total} size={18} color="red" offset={6} fw={700} zIndex={2}>
    <Menu shadow="md" width={280} position="bottom-end">
      <Menu.Target>
        <ActionIcon variant="subtle" color="dark" size="lg" radius="md" aria-label={`Notifications (${total})`}>
          <IconBell size={20} stroke={1.7} />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown
        style={{
          maxHeight: "min(480px, 70dvh)",
          maxWidth: "calc(100vw - 24px)",
          overflowY: "auto",
          overscrollBehaviorY: "contain",
          overflowWrap: "anywhere",
          scrollbarWidth: "thin",
        }}
      >
        {updates.length > 0 && <>
          <Menu.Label>Service &amp; visitor updates ({unreadCount} unread)</Menu.Label>
          {updates.map((item) => {
            const href = item.parkingId ? parkingHref(item.parkingBillId) : item.type.startsWith("VIP_")
              ? item.requestId
                ? `${vipVisitor.href}/${item.requestId}`
                : vipVisitor.href
              : item.type === VISITOR_INVITE_CREATED
                ? "/dashboard/visitors/registration"
              : item.type.startsWith("DELIVERY_")
                ? "/dashboard/visitors/delivery"
                : item.type === "FEEDBACK_SUBMITTED"
                  ? "/dashboard/communication/feedback"
                  : item.type === "BOOKING_REQUESTED" || item.type === "BOOKING_UPDATED"
                    ? "/dashboard/overview/amenities"
                    : item.requestId
                      ? `/dashboard/maintenance/${item.requestId}`
                      : "/dashboard/maintenance";
            return (
              <Menu.Item key={item.id} component={Link} href={href}
                bg={item.readAt ? undefined : "pink.0"}
                onClick={() => { if (!item.readAt) void markRead(item.id); }}>
                <Group justify="space-between" gap="xs" wrap="nowrap" align="flex-start">
                  <Text size="sm" fw={item.readAt ? 500 : 700}>{webNotificationTitle(item.title)}</Text>
                  <Badge size="xs" variant={item.readAt ? "outline" : "light"} color={item.readAt ? "gray" : "pink"} style={{ flexShrink: 0 }}>
                    {item.readAt ? "Read" : "Unread"}
                  </Badge>
                </Group>
                <Text size="xs" c={item.readAt ? "dimmed" : undefined}>{item.message}</Text>
              </Menu.Item>
            );
          })}
          <Menu.Divider />
        </>}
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
        {!!requests?.length && <>
          <Menu.Divider />
          <Menu.Label>Recent requests</Menu.Label>
          {requests.slice(0, 5).map((request) => (
            <Menu.Item key={request.id} component={Link} href={`${request.category === "VIP-Visitor" ? vipVisitor.href : "/dashboard/maintenance"}/${request.id}`}>
              <Text size="sm" fw={500}>{request.code} · {request.category}</Text>
              <Text size="xs" c="dimmed">{request.category === "VIP-Visitor" ? `Host ${request.host ?? "-"} · ${request.requestDateTime}` : `Unit ${request.unit}`}</Text>
            </Menu.Item>
          ))}
        </>}
      </Menu.Dropdown>
    </Menu>
    </Indicator>
  );
}
