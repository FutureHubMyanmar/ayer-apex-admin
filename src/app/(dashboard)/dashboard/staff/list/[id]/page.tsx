"use client";

import { RecordLoadPanel } from "@/components/crud/record-load-panel";
import { DetailPanels } from "@/components/admin-ui/detail-panels";
import { Fields, RelatedRecords } from "@/components/property/property-detail";
import { masterValueEntries } from "@/lib/master-field-context";
import { SectionCard } from "@/components/ui/section-card";
import { VisitorDetailLayout } from "@/components/crud/visitor-detail-layout";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Alert, Button, Stack } from "@mantine/core";
import { IconArrowLeft, IconEdit, IconPlus, IconUser, IconCalendar } from "@tabler/icons-react";
import { DetailLoader } from "@/components/crud/detail-loader";
import { useEmployeeAccess } from "@/components/staff/employee-access";
import { useTranslation } from "@/hooks/useTranslation";
import { ApiError } from "@/lib/client/api";
import { useResourceItem } from "@/lib/client/use-resource";

type HistoryResource = "attendance" | "shifts";

const statusLabels: Record<string, string> = {
  Active: "လုပ်ကိုင်ဆဲ", Inactive: "ရပ်နားထားသည်", Resigned: "နုတ်ထွက်ပြီး",
  Present: "တက်ရောက်သည်", Late: "နောက်ကျသည်", Absent: "ပျက်ကွက်သည်", "On Leave": "ခွင့်ယူထားသည်",
  Scheduled: "စီစဉ်ထားသည်", "In Progress": "လုပ်ဆောင်ဆဲ", Completed: "ပြီးစီးသည်", Missed: "ပျက်ကွက်သည်",
};

function EmployeeHistory({ staffId, resource }: { staffId: string; resource: HistoryResource }) {
  const { lang } = useTranslation();
  const mm = lang === "mm";
  const { canManage } = useEmployeeAccess();
  const attendance = resource === "attendance";
  const title = attendance ? (mm ? "တက်ရောက်မှုမှတ်တမ်း" : "Attendance") : (mm ? "အလုပ်ချိန်ဇယား" : "Shifts");
  const addLabel = attendance ? (mm ? "တက်ရောက်မှု မှတ်တမ်းတင်ရန်" : "Record attendance") : (mm ? "အလုပ်ချိန် သတ်မှတ်ရန်" : "Schedule shift");

  const back = "/dashboard/staff/list/" + encodeURIComponent(staffId);
  return <RelatedRecords resource={resource} filters={{ staffId }} title={title} icon={<IconCalendar size={18} />}
    actions={canManage && <Button data-page-action="create" component={Link} href={`/dashboard/resource-form/${resource}/create?staffId=${encodeURIComponent(staffId)}&returnTo=${encodeURIComponent(`/dashboard/staff/list/${staffId}`)}`} variant="light" size="xs" leftSection={<IconPlus size={15} />}>{addLabel}</Button>}
    columns={[
      ["code", "Code", row => <Link href={`/dashboard/resource-form/${resource}/${encodeURIComponent(row.id)}?returnTo=${encodeURIComponent(back)}${canManage ? "" : "&readonly=1"}`}>{row.code}</Link>],
      ["date", mm ? "ရက်စွဲ" : "Date"], [attendance ? "time" : "shiftTime", mm ? "အလုပ်ချိန်" : "Time"],
      ["status", mm ? "အခြေအနေ" : "Status", row => mm ? statusLabels[row.status] ?? row.status : row.status],
    ]} />;
}

export default function EmployeeProfilePage() {
  const { id } = useParams<{ id: string }>();
  const { canManage } = useEmployeeAccess();
  const { lang } = useTranslation();
  const mm = lang === "mm";
  const profile = useResourceItem("staff", id);
  const employee = profile.data;
  const back = (
    <Button component={Link} href="/dashboard/staff/list" variant="subtle" color="gray" w="fit-content" leftSection={<IconArrowLeft size={16} />}>
      {mm ? "ဝန်ထမ်းစာရင်းသို့" : "Employee List"}
    </Button>
  );

  if (profile.isPending) return <DetailLoader />;
  if (profile.error instanceof ApiError && profile.error.status === 404) return <RecordLoadPanel label="Employee" list="/dashboard/staff/list" error={profile.error} retry={() => void profile.refetch()} />;
  if (profile.isError || !employee) {
    const status = profile.error instanceof ApiError ? profile.error.status : null;
    const messages: Record<number, string> = {
      403: mm ? "ဤဝန်ထမ်းကိုယ်ရေးဖိုင်ကို ကြည့်ရှုခွင့် မရှိပါ။" : "You do not have access to this employee.",
      404: mm ? "ဝန်ထမ်းကို ရှာမတွေ့ပါ။" : "Employee not found.",
    };
    return <Stack>{back}<Alert color="red">
      {messages[status ?? 0] ?? (mm ? "ဝန်ထမ်းကိုယ်ရေးဖိုင် ရယူ၍မရပါ။" : "Could not load the employee profile.")}
      {status !== 404 && status !== 403 && <Button variant="subtle" size="xs" onClick={() => void profile.refetch()}>{mm ? "ပြန်လည်ရယူရန်" : "Retry"}</Button>}
    </Alert></Stack>;
  }

  const details: [string, string | undefined][] = [
    [mm ? "ဝန်ထမ်းအမှတ်" : "Employee ID", employee.code],
    [mm ? "ဌာန" : "Department", employee.dept],
    [mm ? "ရာထူး" : "Position", employee.role],
    [mm ? "အခန်းကဏ္ဍ" : "Role", employee.accountRole],
    [mm ? "အလုပ်စဝင်သည့်နေ့" : "Join date", employee.joinDate],
    [mm ? "ဖုန်း" : "Phone", employee.phone],
    [mm ? "အီးမေးလ်" : "Email", employee.email],
    [mm ? "မိုဘိုင်းအကောင့်" : "Mobile access", mm
      ? (employee.mobileAccess === "Enabled" ? "ဖွင့်ထားသည်" : "မသတ်မှတ်ရသေး")
      : employee.mobileAccess],
  ];

  return <VisitorDetailLayout>
    <DetailPanels key={id} title={employee.name} subtitle={employee.code}
      breadcrumbs={[{ label: mm ? "ဝန်ထမ်းစာရင်း" : "Employee List", href: "/dashboard/staff/list" }, { label: employee.code || employee.name }]}
      actions={canManage && <Button data-page-action="edit" component={Link} href={`/dashboard/resource-form/staff/${encodeURIComponent(id)}/edit?returnTo=${encodeURIComponent(`/dashboard/staff/list/${id}`)}`} variant="light" leftSection={<IconEdit size={16} />}>{mm ? "ကိုယ်ရေးဖိုင် ပြင်ဆင်ရန်" : "Edit profile"}</Button>}
      cards={[
        { metric: "department", label: details[1][0], value: employee.dept },
        { metric: "position", label: details[2][0], value: employee.role },
        { metric: "joinDate", label: details[4][0], value: employee.joinDate },
        { metric: "status", label: mm ? "အခြေအနေ" : "Status", value: mm ? statusLabels[employee.status] ?? employee.status : employee.status },
      ]}
      panels={[
        { id: "attendance", label: mm ? "တက်ရောက်မှုမှတ်တမ်း" : "Attendance", content: <EmployeeHistory key="attendance" staffId={id} resource="attendance" /> },
        { id: "shifts", label: mm ? "အလုပ်ချိန်ဇယား" : "Shifts", content: <EmployeeHistory key="shifts" staffId={id} resource="shifts" /> },
      ]}>
      <SectionCard variant="detail" title={mm ? "ဝန်ထမ်းအချက်အလက်" : "Employee Information"} iconTone="pink" icon={<IconUser size={18} />}>
        <Fields entries={[...details, ...masterValueEntries(employee._raw.masterValues)]} />
      </SectionCard>
    </DetailPanels>
  </VisitorDetailLayout>;
}
