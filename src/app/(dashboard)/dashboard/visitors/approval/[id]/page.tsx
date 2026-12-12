"use client";

import { useResourceItem } from "@/lib/client/use-resource";
import { useRecordActions } from "@/components/crud/record-actions";
import { EditRecordButton } from "@/components/crud/edit-record-button";
import { DetailLoader } from "@/components/crud/detail-loader";
import { PilotPageHeader } from "@/components/admin-ui/pilot-breadcrumb";
import { VisitorApprovalStatusBadge } from "@/components/admin-ui/visitor-approval-status-badge";
import { approvalReturnHref } from "@/lib/admin-ui/visitor-approval-nav";
import { useParams } from "next/navigation";
import {
  Alert, Button, Divider, Grid, Group, Paper, Stack, Text, ThemeIcon, Title,
} from "@mantine/core";
import {
  IconBuildingSkyscraper, IconChevronLeft, IconClock, IconDoorEnter, IconFileDescription,
  IconRotate, IconShieldCheck, IconUser,
} from "@tabler/icons-react";
import { useTranslation } from "@/hooks/useTranslation";
import Link from "next/link";
import { useMemo, type ReactNode } from "react";

const TEXT = {
  en: {
    breadcrumb: "Breadcrumb", dashboard: "Dashboard", visitors: "Visitors", approvals: "Approvals",
    requestDetails: "Request details", approvalDetails: "Approval Details",
    back: "Back to Approvals", retry: "Retry",
    notFound: "This request could not be found.", loadError: "Could not load this request.",
    permissionHint: "You may not have access to this record, or it may have been removed.",
    approve: "Approve Request", reject: "Reject Request", updateStatus: "Update Status",
    approveSuccess: "Request approved.", rejectSuccess: "Request rejected.",
    rejectConfirm: (code: string, visitor: string) =>
      `Reject request ${code} for ${visitor}? The visitor will not be allowed through this gate.`,
    visitor: "Visitor", requestCode: "Request code", status: "Status",
    hostUnit: "Host unit", hostName: "Host name", gate: "Entry gate", purpose: "Purpose",
    requestedAt: "Requested at", securityOfficer: "Security officer", notes: "Notes",
    noNotes: "No notes.", requestInfo: "Request Information", hostDetails: "Host Details",
    additionalNotes: "Additional Notes", quickActions: "Actions",
  },
  mm: {
    breadcrumb: "လမ်းကြောင်း", dashboard: "ဒက်ရှ်ဘုတ်", visitors: "ဧည့်သည်များ", approvals: "အတည်ပြုချက်များ",
    requestDetails: "တောင်းဆိုချက် အသေးစိတ်", approvalDetails: "အတည်ပြုချက် အသေးစိတ်",
    back: "အတည်ပြုချက်များသို့ ပြန်သွားရန်", retry: "ထပ်မံကြိုးစားရန်",
    notFound: "ဤတောင်းဆိုချက်ကို ရှာမတွေ့ပါ။", loadError: "ဤတောင်းဆိုချက်ကို တင်၍မရပါ။",
    permissionHint: "ဤမှတ်တမ်းကို ကြည့်ရှုခွင့် မရှိခြင်း သို့မဟုတ် ဖျက်လိုက်ပြီး ဖြစ်နိုင်ပါသည်။",
    approve: "တောင်းဆိုချက်ကို အတည်ပြုရန်", reject: "တောင်းဆိုချက်ကို ပယ်ချရန်", updateStatus: "အခြေအနေ ပြင်ဆင်ရန်",
    approveSuccess: "တောင်းဆိုချက်ကို အတည်ပြုပြီးပါပြီ။", rejectSuccess: "တောင်းဆိုချက်ကို ပယ်ချပြီးပါပြီ။",
    rejectConfirm: (code: string, visitor: string) =>
      `${visitor} အတွက် တောင်းဆိုချက် ${code} ကို ပယ်ချပါမည်လား။ ဤဝင်ပေါက်မှ ဝင်ရောက်ခွင့် မပြုပါ။`,
    visitor: "ဧည့်သည်", requestCode: "တောင်းဆိုချက် နံပါတ်", status: "အခြေအနေ",
    hostUnit: "အိမ်ရှင် ယူနစ်", hostName: "အိမ်ရှင်အမည်", gate: "ဝင်ပေါက်", purpose: "လာရောက်ရည်ရွယ်ချက်",
    requestedAt: "တောင်းဆိုချိန်", securityOfficer: "လုံခြုံရေးတာဝန်ခံ", notes: "မှတ်ချက်",
    noNotes: "မှတ်ချက် မရှိပါ။", requestInfo: "တောင်းဆိုချက် အချက်အလက်", hostDetails: "အိမ်ရှင် အချက်အလက်",
    additionalNotes: "ထပ်ဆောင်းမှတ်ချက်များ", quickActions: "လုပ်ဆောင်ချက်များ",
  },
} as const;

const valueOrDash = (v: unknown) => (v === null || v === undefined || v === "" ? "-" : String(v));

function Field({ label, icon, children }: { label: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <Stack gap={4}>
      <Text c="dimmed" size="xs" fw={600} tt="uppercase">{label}</Text>
      <Group gap="xs" wrap="nowrap">
        {icon}
        <Text fw={500} size="md" style={{ overflowWrap: "anywhere" }}>{children}</Text>
      </Group>
    </Stack>
  );
}

export default function VisitorApprovalDetailPage() {
  const params = useParams();
  const id = params.id as string;
  const { lang } = useTranslation();
  const t = TEXT[lang === "mm" ? "mm" : "en"];

  const { data: found, isLoading, error, refetch } = useResourceItem("visitor-approvals", id);
  const { update, busy } = useRecordActions("visitor-approvals", id);

  // Previous list context (status/sort/page + private filters) from session storage.
  const returnHref = useMemo(() => approvalReturnHref(), []);
  const item: any = found ? { ...found } : null;
  const breadcrumbCurrent = item?.code ?? t.requestDetails;

  const breadcrumb = [
    { label: t.dashboard, href: "/dashboard" },
    { label: t.visitors, href: "/dashboard/visitors" },
    { label: t.approvals, href: returnHref },
    { label: breadcrumbCurrent },
  ];

  const header = (
    <PilotPageHeader
      breadcrumbAriaLabel={t.breadcrumb}
      breadcrumb={breadcrumb}
      title={item?.code ?? t.approvalDetails}
      subtitle={item ? `${item.visitor ?? ""}` : undefined}
      action={
        item?.status === "Pending" ? (
          <>
            <Button
              color="green"
              variant="filled"
              loading={busy === "Approved"}
              disabled={busy !== null && busy !== "Approved"}
              onClick={() =>
                update({ status: "Approved" }, { success: t.approveSuccess, redirect: returnHref })
              }
            >
              {t.approve}
            </Button>
            <Button
              color="red"
              variant="outline"
              loading={busy === "Rejected"}
              disabled={busy !== null && busy !== "Rejected"}
              onClick={() =>
                update(
                  { status: "Rejected" },
                  {
                    confirm: t.rejectConfirm(item.code ?? "", item.visitor ?? "-"),
                    success: t.rejectSuccess,
                    redirect: returnHref,
                  },
                )
              }
            >
              {t.reject}
            </Button>
          </>
        ) : item ? (
          <EditRecordButton resource="visitor-approvals" row={found!} variant="light" color="teal">
            {t.updateStatus}
          </EditRecordButton>
        ) : undefined
      }
    />
  );

  if (isLoading) {
    return (
      <Stack gap="lg" p={{ base: "sm", sm: "md" }} style={{ maxWidth: 1000, margin: "0 auto", width: "100%" }}>
        {header}
        <DetailLoader />
      </Stack>
    );
  }

  if (error || !item) {
    return (
      <Stack gap="lg" p={{ base: "sm", sm: "md" }} style={{ maxWidth: 1000, margin: "0 auto", width: "100%" }}>
        {header}
        <Alert color="red" variant="light" title={error ? t.loadError : t.notFound}>
          <Stack gap="xs">
            <Text size="sm">{t.permissionHint}</Text>
            <Group>
              {error ? (
                <Button size="xs" variant="light" color="red" leftSection={<IconRotate size={14} />} onClick={() => refetch()}>
                  {t.retry}
                </Button>
              ) : null}
              <Button component={Link} href={returnHref} size="xs" variant="light" leftSection={<IconChevronLeft size={14} />}>
                {t.back}
              </Button>
            </Group>
          </Stack>
        </Alert>
      </Stack>
    );
  }

  return (
    <Stack gap="lg" p={{ base: "sm", sm: "md" }} style={{ maxWidth: 1000, margin: "0 auto", width: "100%" }}>
      {header}

      <Group>
        <Button component={Link} href={returnHref} variant="subtle" color="gray" leftSection={<IconChevronLeft size={16} />} size="sm">
          {t.back}
        </Button>
        <VisitorApprovalStatusBadge status={item.status} lang={lang} size="lg" />
      </Group>

      <Grid gutter="lg">
        <Grid.Col span={{ base: 12, md: 4 }}>
          <Stack gap="md">
            <Paper p="lg" radius="md" withBorder>
              <Stack align="center" gap="lg">
                <ThemeIcon size={96} radius="lg" variant="light" color="teal">
                  <IconShieldCheck size={52} aria-hidden="true" />
                </ThemeIcon>
                <Stack gap={4} align="center">
                  <Text fw={700} size="xl">{item.code}</Text>
                  <Text c="dimmed" size="sm">{t.visitor}: {valueOrDash(item.visitor)}</Text>
                  <Text c="dimmed" size="sm">{t.gate}: {valueOrDash(item.gate)}</Text>
                </Stack>
              </Stack>
            </Paper>
          </Stack>
        </Grid.Col>

        <Grid.Col span={{ base: 12, md: 8 }}>
          <Stack gap="lg">
            <Paper p="lg" radius="md" withBorder>
              <Title order={3} mb="lg" fz="h4">{t.requestInfo}</Title>
              <Grid gutter="lg">
                <Grid.Col span={{ base: 12, sm: 6 }}>
                  <Field label={t.visitor} icon={<IconUser size={14} color="gray" aria-hidden="true" />}>{valueOrDash(item.visitor)}</Field>
                </Grid.Col>
                <Grid.Col span={{ base: 12, sm: 6 }}>
                  <Field label={t.requestCode}>{valueOrDash(item.code)}</Field>
                </Grid.Col>
                <Grid.Col span={{ base: 12, sm: 6 }}>
                  <Field label={t.gate} icon={<IconDoorEnter size={14} color="gray" aria-hidden="true" />}>{valueOrDash(item.gate)}</Field>
                </Grid.Col>
                <Grid.Col span={{ base: 12, sm: 6 }}>
                  <Field label={t.requestedAt} icon={<IconClock size={14} color="gray" aria-hidden="true" />}>{valueOrDash(item.requestedAt)}</Field>
                </Grid.Col>
                <Grid.Col span={{ base: 12, sm: 6 }}>
                  <Field label={t.purpose}>{valueOrDash(item.purpose)}</Field>
                </Grid.Col>
                <Grid.Col span={{ base: 12, sm: 6 }}>
                  <Field label={t.securityOfficer}>{valueOrDash(item.securityOfficer)}</Field>
                </Grid.Col>
              </Grid>
            </Paper>

            <Paper p="lg" radius="md" withBorder>
              <Title order={3} mb="lg" fz="h4">{t.hostDetails}</Title>
              <Grid gutter="lg">
                <Grid.Col span={{ base: 12, sm: 6 }}>
                  <Field label={t.hostUnit} icon={<IconBuildingSkyscraper size={14} color="gray" aria-hidden="true" />}>{valueOrDash(item.hostUnit)}</Field>
                </Grid.Col>
                <Grid.Col span={{ base: 12, sm: 6 }}>
                  <Field label={t.hostName}>{valueOrDash(item.hostName)}</Field>
                </Grid.Col>
              </Grid>
            </Paper>

            <Paper p="lg" radius="md" withBorder>
              <Title order={3} mb="md" fz="h4">{t.additionalNotes}</Title>
              <Group gap="xs" align="flex-start">
                <IconFileDescription size={16} color="gray" aria-hidden="true" />
                {item.notes ? (
                  <Text size="sm" style={{ overflowWrap: "anywhere" }}>{item.notes}</Text>
                ) : (
                  <Text size="sm" c="dimmed">{t.noNotes}</Text>
                )}
              </Group>
              <Divider my="md" />
              <Text size="xs" c="dimmed">
                {t.securityOfficer}: {valueOrDash(item.securityOfficer)}
              </Text>
            </Paper>
          </Stack>
        </Grid.Col>
      </Grid>
    </Stack>
  );
}
