"use client";

import Link from "next/link";
import { NavLink } from "@mantine/core";
import { IconChevronRight, IconUsers } from "@tabler/icons-react";
import { SettingsDetail } from "@/components/settings/settings-detail";
import { SectionCard } from "@/components/ui/section-card";
import { useTranslation } from "@/hooks/useTranslation";
import { integrationsLink } from "@/lib/menu-dashboards";

export default function IntegrationsPage() {
  const mm = useTranslation().lang === "mm";
  const title = integrationsLink.label[mm ? 1 : 0];
  return <SettingsDetail title={title} subtitle={mm ? "ချိတ်ဆက်ထားသော ဝန်ဆောင်မှုများ" : "Manage connected services."}>
      <SectionCard title="HikCentral" variant="detail" iconTone="pink" icon={<IconUsers size={18} />}>
        <NavLink component={Link} href="/dashboard/settings/integrations/hikcentral"
          label="HikCentral Persons" rightSection={<IconChevronRight size={18} />}
          description={mm ? "လူစာရင်း၊ မျက်နှာဓာတ်ပုံနှင့် QR ကုဒ်များကို စီမံရန်" : "Manage people, face photos and QR codes."} />
      </SectionCard>
  </SettingsDetail>;
}
