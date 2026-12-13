"use client";

import { Stack, Text, Title } from "@mantine/core";
import { useRouter } from "next/navigation";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { useTranslation } from "@/hooks/useTranslation";
import { ResourceFormModal } from "./resource-form-modal";

export function ResourceCreatePage({ resource, section, listHref, title }: { resource: string; section: string; listHref: string; title: string }) {
  const router = useRouter();
  const { lang } = useTranslation();
  return <Stack gap="lg" maw={1440} mx="auto">
    <VisitorBreadcrumb items={[{ label: section, href: listHref }, { label: lang === "mm" ? "အသစ်ထည့်ရန်" : "Create" }]} />
    <div><Title order={1}>{title}</Title><Text c="dimmed" size="sm">{lang === "mm" ? "အချက်အလက်များကို ဖြည့်သွင်းပြီး သိမ်းဆည်းပါ။" : "Enter the information below and save your changes."}</Text></div>
    <ResourceFormModal mode="page" resource={resource} opened onClose={() => router.push(listHref)} />
  </Stack>;
}
