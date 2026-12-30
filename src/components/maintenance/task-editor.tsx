"use client";

import { useState } from "react";
import { Alert, Button, Group, Modal, MultiSelect, Select, SimpleGrid, Stack, Textarea, TextInput } from "@mantine/core";
import { cancelButtonProps, createButtonProps, saveButtonProps } from "@/components/crud/form-action-props";
import { notifications } from "@mantine/notifications";
import { useTranslation } from "@/hooks/useTranslation";
import { useServiceTaskOptions, type StaffOption } from "@/lib/client/service-task-options";
import { useResourceList, useResourceMutations, type ResourceRow } from "@/lib/client/use-resource";
import { SectionCard } from "@/components/ui/section-card";

const TYPES = ["Plumbing", "Electrical", "HVAC", "Appliance", "Structural", "Pest Control", "Cleaning", "Laundry", "Other"];

export function TaskEditor({ request, task, followUp, standalone, onClose, onSaved, page = false }: {
  request?: ResourceRow;
  task?: ResourceRow;
  followUp?: boolean;
  standalone?: boolean;
  onClose: () => void;
  onSaved?: (task: ResourceRow) => void;
  page?: boolean;
}) {
  const { lang } = useTranslation();
  const mm = lang === "mm";
  const editing = !!task && !followUp;
  const linkedRequestId = task?.requestId ?? request?.id;
  const requests = useResourceList("maintenance-requests", undefined, !linkedRequestId && !editing && !standalone);
  const options = useServiceTaskOptions();
  const { create, update } = useResourceMutations("work-orders");
  const originalStaffIds: string[] = editing ? (task.staffIds ?? (task.staffId ? [task.staffId] : [])) : [];
  const [draft, setDraft] = useState({
    requestId: linkedRequestId ?? "",
    name: editing ? task.task : "",
    location: task?.location ?? request?.unit ?? "",
    category: task?.category ?? null,
    priority: task?.priority ?? null,
    status: editing ? task.status : "Pending",
    department: editing ? task.department ?? "" : "",
    staffIds: originalStaffIds,
    technicianId: editing ? task.technicianId ?? null : null,
    reason: "",
  });
  const staff = options.data?.staff ?? [];
  const staffGroups = new Map<string, { value: string; label: string }[]>();
  for (const person of staff) {
    const department = person.department?.trim() || "";
    if (draft.department && department !== draft.department && !originalStaffIds.includes(person.id)) continue;
    const group = department || (mm ? "ဌာနမသတ်မှတ်ရသေး" : "No department");
    const entries = staffGroups.get(group) ?? [];
    entries.push({ value: person.id, label: [person.name, person.position].filter(Boolean).join(" · ") });
    staffGroups.set(group, entries);
  }
  const staffData = [...staffGroups].sort(([a], [b]) => a.localeCompare(b)).map(([group, items]) => ({ group, items }));
  const formerStaff = (task?.assignedStaffMembers ?? []) as StaffOption[];
  const unavailable = formerStaff.filter(person => originalStaffIds.includes(person.id) && !staff.some(active => active.id === person.id));
  if (unavailable.length) staffData.push({ group: mm ? "တာဝန်ပေးထားပြီးသူများ" : "Previously assigned", items: unavailable.map(person => ({ value: person.id, label: person.name })) });

  const departments = [...new Set([draft.department, ...staff.map(person => person.department?.trim())].filter((department): department is string => !!department))].sort();
  const approved = requests.rows.filter(row => (row.category === "VIP-Visitor" || row.approvedAt) && !["Completed", "Cancelled"].includes(row.status));
  const requestLabel = request?.code ?? task?.requestCode ?? linkedRequestId;
  const busy = create.isPending || update.isPending;
  const technicianWithoutMobile = options.data?.technicians.find(person => person.id === draft.technicianId)?.mobileEnabled === false;

  const save = async () => {
    const values = { task: draft.name.trim(), location: draft.location.trim(), category: draft.category, priority: draft.priority ?? undefined,
      status: draft.status, department: draft.department || null, staffIds: draft.staffIds, technicianId: draft.technicianId };
    try {
      const saved = editing
        ? await update.mutateAsync({ id: task.id, values })
        : await create.mutateAsync({ ...values, requestId: draft.requestId || null,
            ...(followUp && task ? { followUpOfId: task.id, complaintReason: draft.reason.trim() } : {}) });
      notifications.show({ color: "green", message: mm ? "လုပ်ငန်းတာဝန် သိမ်းပြီးပါပြီ" : "Task saved" });
      if (page && onSaved) onSaved(saved);
      else {
        onClose();
        onSaved?.(saved);
      }
    } catch (error) {
      notifications.show({ color: "red", message: (error as Error).message });
    }
  };

  const content =
    <form onSubmit={event => { event.preventDefault(); if (!busy) void save(); }}>
      <Stack>
        {linkedRequestId && <TextInput label={mm ? "ဆက်စပ်တောင်းဆိုချက်" : "Maintenance request"} value={requestLabel} readOnly />}
        {!linkedRequestId && !editing && !standalone && <Select label={mm ? "အတည်ပြုထားသော တောင်းဆိုချက်" : "Approved request"} placeholder={mm ? "အတည်ပြုထားသော တောင်းဆိုချက်" : "Approved request"} required searchable
          data={approved.map(row => ({ value: row.id, label: `${row.code} · ${row.unit} · ${row.category}` }))} value={draft.requestId || null}
          onChange={value => {
            const row = approved.find(candidate => candidate.id === value);
            setDraft(previous => ({ ...previous, requestId: value ?? "", location: row?.unit ?? "" }));
          }} />}
        <Textarea label={mm ? "လုပ်ငန်းတာဝန်" : "Task"} placeholder={mm ? "လုပ်ငန်းတာဝန်" : "Task"} autosize minRows={1} maxRows={8} required value={draft.name} onChange={event => setDraft({ ...draft, name: event.currentTarget.value })} />
        <SimpleGrid cols={{ base: 1, sm: 3 }}>
          <Select label={mm ? "ဝန်ဆောင်မှု အမျိုးအစား" : "Service type"} placeholder={mm ? "ဝန်ဆောင်မှု အမျိုးအစား" : "Service type"} required data={draft.category && !TYPES.includes(draft.category) ? [...TYPES, draft.category] : TYPES} value={draft.category} onChange={value => setDraft({ ...draft, category: value })} />
          <Select label={mm ? "ဦးစားပေး" : "Priority"} placeholder={mm ? "ဦးစားပေး" : "Priority"} data={["Low", "Medium", "High", "Urgent"]} value={draft.priority} onChange={value => setDraft({ ...draft, priority: value })} />
          <TextInput label={mm ? "နေရာ" : "Location"} placeholder={mm ? "နေရာ" : "Location"} required value={draft.location} onChange={event => setDraft({ ...draft, location: event.currentTarget.value })} />
        </SimpleGrid>
        <SimpleGrid cols={{ base: 1, sm: 3 }}>
          <Select label={mm ? "ဌာန" : "Department"} placeholder={mm ? "ဌာန" : "Department"} searchable clearable data={departments} value={draft.department || null}
            disabled={editing && !!task.department || options.isPending}
            onChange={value => setDraft(previous => ({ ...previous, department: value ?? "", staffIds: previous.staffIds.filter(id =>
              originalStaffIds.includes(id) || !value || staff.find(person => person.id === id)?.department?.trim() === value) }))} />
          <MultiSelect label={mm ? "တာဝန်ပေးမည့် ဝန်ထမ်းများ" : "Assigned staff"} placeholder={mm ? "တာဝန်ပေးမည့် ဝန်ထမ်းများ" : "Assigned staff"} searchable maxValues={50} disabled={options.isPending} value={draft.staffIds} data={staffData}
            description={originalStaffIds.length ? (mm ? "ရှိပြီးသား ဝန်ထမ်းကို ပြောင်းရန် follow-up task ဖန်တီးပါ။" : "Use a follow-up task to replace previously assigned staff.") : undefined}
            onChange={staffIds => setDraft(previous => ({ ...previous, staffIds: [...new Set([...originalStaffIds, ...staffIds])] }))} />
          <Select label={mm ? "တာဝန်ပေးမည့် စက်မှုကျွမ်းကျင်သူ" : "Assigned technician (optional)"} placeholder={mm ? "တာဝန်ပေးမည့် စက်မှုကျွမ်းကျင်သူ" : "Assigned technician (optional)"} searchable clearable
            disabled={options.isPending || editing && !!task.technicianId}
            description={technicianWithoutMobile
              ? (mm ? "Mobile notification ရရန် Technician record မှာ Servicer account ချိတ်ထားပါ။" : "Link this technician's Servicer account to send mobile notifications.")
              : undefined}
            data={(options.data?.technicians ?? []).map(person => ({ value: person.id, label: `${person.name} · ${person.specialty}` }))}
            value={draft.technicianId} onChange={technicianId => setDraft(previous => ({ ...previous, technicianId }))} />
        </SimpleGrid>
        {editing && <Select label={mm ? "အခြေအနေ" : "Status"} placeholder={mm ? "အခြေအနေ" : "Status"} required data={["Pending", "In Progress", "Completed", "Cancelled"]}
          value={draft.status} onChange={value => setDraft({ ...draft, status: value ?? "Pending" })} />}
        {followUp && <Textarea label={mm ? "ဆက်လက်လုပ်ဆောင်ရသည့် အကြောင်းရင်း" : "Follow-up reason"} placeholder={mm ? "ဆက်လက်လုပ်ဆောင်ရသည့် အကြောင်းရင်း" : "Follow-up reason"} required minRows={3}
          value={draft.reason} onChange={event => setDraft({ ...draft, reason: event.currentTarget.value })} />}
        {options.error && <Alert color="red">{options.error.message}</Alert>}
        <Group justify="flex-end">
          <Button {...cancelButtonProps} type="button" disabled={busy} onClick={onClose}>
            {mm ? "မလုပ်တော့ပါ" : "Cancel"}
          </Button>
          <Button data-page-action={editing ? "edit" : "create"} data-action-resource="work-orders" {...(editing ? saveButtonProps : createButtonProps)} color="apex" type="submit" loading={busy}
            disabled={(!editing && !standalone && !draft.requestId) || !draft.name.trim() || !draft.category || !draft.location.trim() || !!followUp && !draft.reason.trim()}>
            {editing ? (mm ? "သိမ်းရန်" : "Save task") : (mm ? "ဖန်တီးရန်" : "Create task")}
          </Button>
        </Group>
      </Stack>
    </form>;
  if (page) return <SectionCard title={followUp ? "Follow-up task" : editing ? "Edit task" : "Create task"}>{content}</SectionCard>;
  return <Modal opened onClose={onClose} closeOnClickOutside={!busy} closeOnEscape={!busy} size="xl"
    title={followUp ? (mm ? "ဆက်လက်လုပ်ဆောင်မည့် အလုပ်ဖန်တီးရန်" : "Create follow-up task") : editing ? (mm ? "လုပ်ငန်းတာဝန် ပြင်ဆင်ရန်" : "Edit Task") : (mm ? "လုပ်ငန်းတာဝန် ဖန်တီးရန်" : "Create Task")}>{content}</Modal>;
}
