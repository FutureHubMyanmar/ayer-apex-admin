"use client";

import Link from "next/link";
import { Container, NavLink, Paper, Stack, Title } from "@mantine/core";
import { IconChevronRight, IconUsers } from "@tabler/icons-react";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { useTranslation } from "@/hooks/useTranslation";
import { integrationsLink } from "@/lib/menu-dashboards";

export default function IntegrationsPage() {
  const mm = useTranslation().lang === "mm";
  const title = integrationsLink.label[mm ? 1 : 0];
  return <Container size="lg" py="xl">
    <Stack gap="lg">
      <VisitorBreadcrumb items={[{ label: mm ? "ဆက်တင်များ" : "Settings", href: "/dashboard/overview/settings" }, { label: title }]} />
      <Title order={1}>{title}</Title>
      <Paper withBorder radius="md" p="xs">
        <NavLink component={Link} href="/dashboard/settings/integrations/hikcentral"
          label="HikCentral" leftSection={<IconUsers size={22} />} rightSection={<IconChevronRight size={18} />}
          description={mm ? "လူစာရင်း၊ မျက်နှာဓာတ်ပုံနှင့် QR ကုဒ်များကို စီမံရန်" : "Manage people, face photos and QR codes."} />
      </Paper>
    </Stack>
  </Container>;
}
