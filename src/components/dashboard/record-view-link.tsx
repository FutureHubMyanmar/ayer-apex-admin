"use client";

import { ActionIcon } from "@mantine/core";
import { IconEye } from "@tabler/icons-react";
import Link from "next/link";
import { useTranslation } from "@/hooks/useTranslation";

export function RecordViewLink({ href, record }: { href: string; record: string }) {
  const { lang } = useTranslation();
  const label = lang === "mm" ? `${record} ကြည့်ရန်` : `View ${record}`;
  return (
    <ActionIcon component={Link} href={href} variant="subtle" color="#b0163f"
      size="lg" aria-label={label} title={label}>
      <IconEye size={18} aria-hidden="true" />
    </ActionIcon>
  );
}
