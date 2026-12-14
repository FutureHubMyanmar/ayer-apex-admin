"use client";

import { Stack, Text, Title } from "@mantine/core";
import { useRouter } from "next/navigation";
import { VisitorBreadcrumb } from "@/components/visitor/visitor-breadcrumb";
import { useTranslation } from "@/hooks/useTranslation";
import { ResourceFormModal } from "./resource-form-modal";
import { visitorStyledResources } from "./visitor-styled-resources";
import visitorStyles from "@/components/visitor/visitor-pass-create.module.css";

export function ResourceCreatePage({ resource, section, listHref, title }: { resource: string; section: string; listHref: string; title: string }) {
  const router = useRouter();
  const { lang } = useTranslation();
  if (visitorStyledResources.has(resource) || resource !== "visitor-approvals") return <div className={visitorStyles.root} lang={lang === "mm" ? "my" : "en"}>
    <div className={visitorStyles.workspace}>
      <section className={visitorStyles.heading}>
        <VisitorBreadcrumb items={[{ label: section, href: listHref }, { label: lang === "mm" ? "အသစ်ထည့်ရန်" : "Create" }]} />
        <h1>{title}</h1><p>{lang === "mm" ? "အချက်အလက်များကို ဖြည့်သွင်းပြီး သိမ်းဆည်းပါ။" : "Enter the information below and save your changes."}</p>
      </section>
      <ResourceFormModal mode="page" resource={resource} opened onClose={() => router.push(listHref)} />
    </div>
  </div>;
  return <Stack gap="lg" maw={1440} mx="auto">
    <VisitorBreadcrumb items={[{ label: section, href: listHref }, { label: lang === "mm" ? "အသစ်ထည့်ရန်" : "Create" }]} />
    <div><Title order={1}>{title}</Title><Text c="dimmed" size="sm">{lang === "mm" ? "အချက်အလက်များကို ဖြည့်သွင်းပြီး သိမ်းဆည်းပါ။" : "Enter the information below and save your changes."}</Text></div>
    <ResourceFormModal mode="page" resource={resource} opened onClose={() => router.push(listHref)} />
  </Stack>;
}
