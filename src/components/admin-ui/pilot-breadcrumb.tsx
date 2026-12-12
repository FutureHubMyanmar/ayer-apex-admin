"use client";

/**
 * Pilot shared header pieces (Phase 1A): breadcrumb + page header.
 * Used only by the pilot pages (Dashboard, Visitor Approvals list/detail)
 * so rollout pages keep their current layout until Phase 3.
 */
import { Anchor, Box, Breadcrumbs, Group, Stack, Text, Title } from "@mantine/core";
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import Link from "next/link";
import type { ReactNode } from "react";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export function PilotBreadcrumb({ items, ariaLabel = "Breadcrumb" }: { items: BreadcrumbItem[]; ariaLabel?: string }) {
  if (!items.length) return null;
  const parent = items.length > 1 ? items[items.length - 2] : null;
  const current = items[items.length - 1];

  return (
    <>
      {/* Desktop: full trail */}
      <Box component="nav" aria-label={ariaLabel} visibleFrom="sm">
        <Breadcrumbs separator={<IconChevronRight size={14} aria-hidden="true" />} separatorMargin="xs">
          {items.map((item, i) =>
            item.href && i < items.length - 1 ? (
              <Anchor key={`${item.label}-${i}`} component={Link} href={item.href} size="sm" c="dimmed">
                {item.label}
              </Anchor>
            ) : (
              <Text key={`${item.label}-${i}`} component="span" size="sm" fw={600} aria-current={i === items.length - 1 ? "page" : undefined}>
                {item.label}
              </Text>
            ),
          )}
        </Breadcrumbs>
      </Box>
      {/* Mobile: trail does not fit, so show only the nearest parent link */}
      <Box component="nav" aria-label={ariaLabel} hiddenFrom="sm">
        {parent?.href ? (
          <Anchor component={Link} href={parent.href} size="sm" c="dimmed" aria-label={parent.label}>
            <Group gap={2} wrap="nowrap">
              <IconChevronLeft size={14} aria-hidden="true" />
              <Text component="span" size="sm">{parent.label}</Text>
            </Group>
          </Anchor>
        ) : (
          <Text size="sm" fw={600} aria-current="page">{current.label}</Text>
        )}
      </Box>
    </>
  );
}

export function PilotPageHeader({
  breadcrumb,
  breadcrumbAriaLabel,
  title,
  subtitle,
  action,
}: {
  breadcrumb?: BreadcrumbItem[];
  breadcrumbAriaLabel?: string;
  title: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <Stack gap="xs">
      {breadcrumb ? <PilotBreadcrumb items={breadcrumb} ariaLabel={breadcrumbAriaLabel} /> : null}
      <Group justify="space-between" align="flex-start" wrap="wrap" gap="sm">
        <Stack gap={2} style={{ flex: "1 1 auto", minWidth: 0 }}>
          <Title order={1} fz={{ base: 26, sm: 30 }} lh={1.15}>
            {title}
          </Title>
          {subtitle ? (
            <Text c="dimmed" size="sm">
              {subtitle}
            </Text>
          ) : null}
        </Stack>
        {action ? (
          <Group gap="xs" wrap="wrap" style={{ flexShrink: 0 }}>
            {action}
          </Group>
        ) : null}
      </Group>
    </Stack>
  );
}
